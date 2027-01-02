import type {
  AsyncResult,
  ParseError,
  PlanNode,
  SqlExplainDialect,
} from './types';

export const MAX_EXPLAIN_BYTES = 5 * 1024 * 1024;
export const MAX_EXPLAIN_DEPTH = 64;
export const MAX_PLAN_NODES = 2_000;
export const MAX_XML_DEPTH = 128;
export const MAX_XML_NODES = 10_000;

const textEncoder = new TextEncoder();

interface XmlElement {
  name: string;
  localName: string;
  attrs: Record<string, string>;
  children: XmlElement[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNonNegativeNumber(value: unknown): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed === '') return 0;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }
  return 0;
}

function hasNumericValue(value: unknown): boolean {
  if (typeof value === 'number') {
    return Number.isFinite(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed !== '' && Number.isFinite(Number(trimmed));
  }
  return false;
}

function stripBom(raw: string): string {
  return raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
}

type NextIdFn = () => AsyncResult<string, ParseError>;

function createIdGenerator(): NextIdFn {
  let counter = 0;
  return () => {
    counter += 1;
    if (counter > MAX_PLAN_NODES) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: `EXPLAIN plan exceeds maximum node limit (${MAX_PLAN_NODES}).`,
        },
      };
    }
    return { ok: true, data: `plan-${counter}` };
  };
}

// ============================================================================
// 1. PostgreSQL EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
// ============================================================================

function buildPostgresPlanNode(
  rawNode: Record<string, unknown>,
  nextId: NextIdFn,
  depth: number
): AsyncResult<PlanNode, ParseError> {
  if (depth > MAX_EXPLAIN_DEPTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: `EXPLAIN plan exceeds maximum nesting depth (${MAX_EXPLAIN_DEPTH}).`,
      },
    };
  }

  const idRes = nextId();
  if (!idRes.ok) {
    return idRes;
  }

  const nodeType = rawNode['Node Type'];
  if (typeof nodeType !== 'string' || nodeType.trim() === '') {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: 'Plan node is missing a valid "Node Type" string.',
      },
    };
  }

  const rawRelation = rawNode['Relation Name'];
  const relation =
    typeof rawRelation === 'string' && rawRelation.trim() !== ''
      ? rawRelation.trim()
      : undefined;

  const rawRowsRemoved = rawNode['Rows Removed by Filter'];
  const rowsRemoved =
    typeof rawRowsRemoved === 'number' && Number.isFinite(rawRowsRemoved)
      ? Math.max(0, rawRowsRemoved)
      : undefined;

  const children: PlanNode[] = [];
  const rawPlans = rawNode['Plans'];
  if (rawPlans !== undefined) {
    if (!Array.isArray(rawPlans)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: `Plan node "${nodeType}" has a non-array "Plans" field.`,
        },
      };
    }

    for (const child of rawPlans) {
      if (!isRecord(child)) {
        return {
          ok: false,
          error: {
            code: 'INVALID_SCHEMA',
            message: `Child plan under "${nodeType}" must be an object.`,
          },
        };
      }
      const parsedChild = buildPostgresPlanNode(child, nextId, depth + 1);
      if (!parsedChild.ok) {
        return parsedChild;
      }
      children.push(parsedChild.data);
    }
  }

  return {
    ok: true,
    data: {
      id: idRes.data,
      nodeType: nodeType.trim(),
      relation,
      dialect: 'postgresql',
      actualTimeMs: toNonNegativeNumber(rawNode['Actual Total Time']),
      estRows: toNonNegativeNumber(rawNode['Plan Rows']),
      actualRows: toNonNegativeNumber(rawNode['Actual Rows']),
      rowsRemoved,
      bufferHits: toNonNegativeNumber(rawNode['Shared Hit Blocks']),
      diskReads: toNonNegativeNumber(rawNode['Shared Read Blocks']),
      children,
    },
  };
}

// ============================================================================
// 2. SQL Server Showplan XML (.sqlplan / SET STATISTICS XML ON)
// ============================================================================

function decodeXmlEntities(value: string): string {
  return value.replace(
    /&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,
    (match, entity: string) => {
      switch (entity) {
        case 'lt':
          return '<';
        case 'gt':
          return '>';
        case 'amp':
          return '&';
        case 'quot':
          return '"';
        case 'apos':
          return "'";
        default: {
          const code = entity.startsWith('#x')
            ? Number.parseInt(entity.slice(2), 16)
            : Number.parseInt(entity.slice(1), 10);
          if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
            return String.fromCodePoint(code);
          }
          return match;
        }
      }
    }
  );
}

function getLocalTagName(name: string): string {
  const colonIdx = name.lastIndexOf(':');
  return colonIdx >= 0 ? name.slice(colonIdx + 1) : name;
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n';
}

function parseXmlDocument(xml: string): AsyncResult<XmlElement, ParseError> {
  const len = xml.length;
  let pos = 0;
  let nodeCount = 0;
  const stack: XmlElement[] = [];
  let root: XmlElement | null = null;

  const fail = (message: string): AsyncResult<XmlElement, ParseError> => ({
    ok: false,
    error: { code: 'INVALID_SCHEMA', message },
  });

  while (pos < len) {
    const lt = xml.indexOf('<', pos);
    if (lt === -1) {
      break;
    }
    pos = lt;

    // Processing instruction: <?xml ...?>
    if (xml.startsWith('<?', pos)) {
      const endPi = xml.indexOf('?>', pos + 2);
      if (endPi === -1) {
        return fail('Malformed XML: unterminated processing instruction.');
      }
      pos = endPi + 2;
      continue;
    }

    // Comment: <!-- ... -->
    if (xml.startsWith('<!--', pos)) {
      const endComment = xml.indexOf('-->', pos + 4);
      if (endComment === -1) {
        return fail('Malformed XML: unterminated comment.');
      }
      pos = endComment + 3;
      continue;
    }

    // CDATA: <![CDATA[ ... ]]>
    if (xml.startsWith('<![CDATA[', pos)) {
      const endCdata = xml.indexOf(']]>', pos + 9);
      if (endCdata === -1) {
        return fail('Malformed XML: unterminated CDATA section.');
      }
      pos = endCdata + 3;
      continue;
    }

    // Reject DOCTYPE / ENTITY declarations to avoid unsafe XML constructs
    if (xml.startsWith('<!', pos)) {
      return fail(
        'Unsupported XML declaration (<!DOCTYPE / <!ENTITY is not allowed).'
      );
    }

    // Closing tag: </TagName>
    if (xml.startsWith('</', pos)) {
      pos += 2;
      while (pos < len && isWhitespace(xml[pos])) pos += 1;
      const nameStart = pos;
      while (pos < len && !isWhitespace(xml[pos]) && xml[pos] !== '>') {
        pos += 1;
      }
      const closeName = xml.slice(nameStart, pos);
      while (pos < len && isWhitespace(xml[pos])) pos += 1;
      if (pos >= len || xml[pos] !== '>') {
        return fail(`Malformed XML: expected ">" in closing tag </${closeName}>.`);
      }
      pos += 1;

      const popped = stack.pop();
      if (!popped || popped.name !== closeName) {
        return fail(
          `Malformed XML: mismatched closing tag </${closeName}>${popped ? ` (expected </${popped.name}>)` : ''}.`
        );
      }
      continue;
    }

    // Opening tag: <TagName attr="value" ... /?>
    pos += 1;
    const nameStart = pos;
    while (
      pos < len &&
      !isWhitespace(xml[pos]) &&
      xml[pos] !== '>' &&
      xml[pos] !== '/'
    ) {
      pos += 1;
    }
    const tagName = xml.slice(nameStart, pos);
    if (!tagName) {
      return fail('Malformed XML: empty tag name.');
    }

    const attrs = Object.create(null) as Record<string, string>;
    let selfClosing = false;

    while (pos < len) {
      while (pos < len && isWhitespace(xml[pos])) pos += 1;
      if (pos >= len) {
        return fail(`Malformed XML: unterminated tag <${tagName}>.`);
      }
      if (xml[pos] === '>') {
        pos += 1;
        break;
      }
      if (xml[pos] === '/' && xml[pos + 1] === '>') {
        selfClosing = true;
        pos += 2;
        break;
      }

      const attrStart = pos;
      while (
        pos < len &&
        !isWhitespace(xml[pos]) &&
        xml[pos] !== '=' &&
        xml[pos] !== '>' &&
        xml[pos] !== '/'
      ) {
        pos += 1;
      }
      const attrName = xml.slice(attrStart, pos);
      if (!attrName) {
        return fail(`Malformed XML: invalid attribute in <${tagName}>.`);
      }

      while (pos < len && isWhitespace(xml[pos])) pos += 1;
      if (xml[pos] !== '=') {
        return fail(`Malformed XML: expected "=" after attribute "${attrName}".`);
      }
      pos += 1;
      while (pos < len && isWhitespace(xml[pos])) pos += 1;

      const quote = xml[pos];
      if (quote !== '"' && quote !== "'") {
        return fail(
          `Malformed XML: expected quote for attribute "${attrName}".`
        );
      }
      pos += 1;
      const valStart = pos;
      const valEnd = xml.indexOf(quote, valStart);
      if (valEnd === -1) {
        return fail(
          `Malformed XML: unterminated value for attribute "${attrName}".`
        );
      }
      attrs[getLocalTagName(attrName)] = decodeXmlEntities(
        xml.slice(valStart, valEnd)
      );
      pos = valEnd + 1;
    }

    nodeCount += 1;
    if (nodeCount > MAX_XML_NODES) {
      return fail(
        `SQL Server XML plan exceeds maximum element limit (${MAX_XML_NODES}).`
      );
    }

    const element: XmlElement = {
      name: tagName,
      localName: getLocalTagName(tagName),
      attrs,
      children: [],
    };

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(element);
    } else if (!root) {
      root = element;
    } else {
      return fail('Malformed XML: multiple root elements found.');
    }

    if (!selfClosing) {
      if (stack.length + 1 > MAX_XML_DEPTH) {
        return fail(
          `SQL Server XML exceeds maximum tag nesting depth (${MAX_XML_DEPTH}).`
        );
      }
      stack.push(element);
    }
  }

  if (stack.length > 0) {
    return fail(
      `Malformed XML: unclosed tag <${stack[stack.length - 1].name}>.`
    );
  }

  if (!root) {
    return fail('SQL Server XML document does not contain a root element.');
  }

  return { ok: true, data: root };
}

function cleanSqlServerIdentifier(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/^\[|\]$/g, '').trim();
  return cleaned !== '' ? cleaned : undefined;
}

function findTopLevelRelOps(element: XmlElement): XmlElement[] {
  if (element.localName === 'RelOp') {
    return [element];
  }
  const found: XmlElement[] = [];
  for (const child of element.children) {
    found.push(...findTopLevelRelOps(child));
  }
  return found;
}

function buildSqlServerPlanNode(
  relOp: XmlElement,
  nextId: NextIdFn,
  depth: number
): AsyncResult<PlanNode, ParseError> {
  if (depth > MAX_EXPLAIN_DEPTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: `SQL Server execution plan exceeds maximum nesting depth (${MAX_EXPLAIN_DEPTH}).`,
      },
    };
  }

  const idRes = nextId();
  if (!idRes.ok) {
    return idRes;
  }

  const physicalOp = relOp.attrs['PhysicalOp']?.trim();
  const logicalOp = relOp.attrs['LogicalOp']?.trim();
  const nodeType = physicalOp || logicalOp;

  if (!nodeType) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: 'SQL Server <RelOp> node is missing PhysicalOp / LogicalOp.',
      },
    };
  }

  const estRows = toNonNegativeNumber(relOp.attrs['EstimateRows']);
  const subtreeCost = toNonNegativeNumber(
    relOp.attrs['EstimatedTotalSubtreeCost']
  );

  let relation: string | undefined;
  let hasRuntime = false;
  let runtimeActualRows = 0;
  let runtimeRowsRead = 0;
  let runtimeMaxElapsedMs = 0;
  let runtimeLogicalReads = 0;
  let runtimePhysicalReads = 0;
  const childRelOps: XmlElement[] = [];

  const scanOperatorSubtree = (node: XmlElement) => {
    for (const child of node.children) {
      if (child.localName === 'RelOp') {
        childRelOps.push(child);
        continue;
      }

      if (child.localName === 'RunTimeInformation') {
        for (const counter of child.children) {
          if (counter.localName === 'RunTimeCountersPerThread') {
            hasRuntime = true;
            runtimeActualRows += toNonNegativeNumber(
              counter.attrs['ActualRows']
            );
            runtimeRowsRead += toNonNegativeNumber(
              counter.attrs['ActualRowsRead']
            );
            runtimeMaxElapsedMs = Math.max(
              runtimeMaxElapsedMs,
              toNonNegativeNumber(counter.attrs['ActualElapsedms'])
            );
            runtimeLogicalReads += toNonNegativeNumber(
              counter.attrs['ActualLogicalReads']
            );
            runtimePhysicalReads +=
              toNonNegativeNumber(counter.attrs['ActualPhysicalReads']) +
              toNonNegativeNumber(counter.attrs['ActualReadAheads']);
          }
        }
        continue;
      }

      if (child.localName === 'Object' && !relation) {
        const table = cleanSqlServerIdentifier(child.attrs['Table']);
        const schema = cleanSqlServerIdentifier(child.attrs['Schema']);
        if (table) {
          relation =
            schema && schema.toLowerCase() !== 'dbo'
              ? `${schema}.${table}`
              : table;
        }
      }

      scanOperatorSubtree(child);
    }
  };

  scanOperatorSubtree(relOp);

  const children: PlanNode[] = [];
  for (const childRelOp of childRelOps) {
    const parsedChild = buildSqlServerPlanNode(childRelOp, nextId, depth + 1);
    if (!parsedChild.ok) {
      return parsedChild;
    }
    children.push(parsedChild.data);
  }

  const actualRows = hasRuntime ? runtimeActualRows : estRows;
  const actualTimeMs = hasRuntime
    ? runtimeMaxElapsedMs
    : Math.round(subtreeCost * 1000) / 1000;
  const rowsRemoved =
    hasRuntime && runtimeRowsRead > runtimeActualRows
      ? Math.round(runtimeRowsRead - runtimeActualRows)
      : undefined;

  return {
    ok: true,
    data: {
      id: idRes.data,
      nodeType,
      relation,
      dialect: 'sqlserver',
      isEstimated: hasRuntime ? undefined : true,
      actualTimeMs,
      estRows,
      actualRows,
      rowsRemoved,
      bufferHits: hasRuntime ? runtimeLogicalReads : 0,
      diskReads: hasRuntime ? runtimePhysicalReads : 0,
      children,
    },
  };
}

function parseSqlServerXml(rawXml: string): AsyncResult<PlanNode, ParseError> {
  const xmlDoc = parseXmlDocument(rawXml);
  if (!xmlDoc.ok) {
    return xmlDoc;
  }

  const topRelOps = findTopLevelRelOps(xmlDoc.data);
  if (topRelOps.length === 0) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message:
          'Invalid SQL Server execution plan XML (no <RelOp> operators found).',
      },
    };
  }

  // When a batch contains multiple statements, pick the highest-cost statement plan
  let primaryRelOp = topRelOps[0];
  let bestCost = toNonNegativeNumber(
    primaryRelOp.attrs['EstimatedTotalSubtreeCost']
  );
  for (let i = 1; i < topRelOps.length; i += 1) {
    const cost = toNonNegativeNumber(
      topRelOps[i].attrs['EstimatedTotalSubtreeCost']
    );
    if (cost > bestCost) {
      bestCost = cost;
      primaryRelOp = topRelOps[i];
    }
  }

  return buildSqlServerPlanNode(primaryRelOp, createIdGenerator(), 1);
}

// ============================================================================
// 3. MySQL / MariaDB EXPLAIN FORMAT=JSON (and ANALYZE FORMAT=JSON)
// ============================================================================

function formatMysqlAccessType(accessType: unknown): string {
  const raw = typeof accessType === 'string' ? accessType.trim() : '';
  const lower = raw.toLowerCase();
  if (lower === 'all') return 'Full Table Scan (ALL)';
  if (lower === 'index') return 'Full Index Scan (index)';
  if (lower === 'range') return 'Index Range Scan (range)';
  if (
    lower === 'ref' ||
    lower === 'eq_ref' ||
    lower === 'const' ||
    lower === 'system' ||
    lower === 'ref_or_null' ||
    lower === 'unique_subquery' ||
    lower === 'index_subquery'
  ) {
    return `Index Lookup (${raw})`;
  }
  if (lower === 'index_merge') return 'Index Merge';
  if (lower === 'fulltext') return 'Fulltext Index Scan';
  return raw ? `Table Access (${raw})` : 'Table Scan';
}

function getMysqlCostInfo(
  node: Record<string, unknown>
): Record<string, unknown> | null {
  return isRecord(node['cost_info']) ? node['cost_info'] : null;
}

function collectAttachedSubqueries(
  node: Record<string, unknown>,
  nextId: NextIdFn,
  depth: number
): AsyncResult<PlanNode[], ParseError> {
  const subNodes: PlanNode[] = [];

  const materialized = node['materialized_from_subquery'];
  if (isRecord(materialized) && isRecord(materialized['query_block'])) {
    const parsed = buildMysqlQueryBlock(
      materialized['query_block'],
      nextId,
      depth + 1
    );
    if (!parsed.ok) return parsed;
    subNodes.push(parsed.data);
  }

  const attached = node['attached_subqueries'];
  if (Array.isArray(attached)) {
    for (const item of attached) {
      if (isRecord(item) && isRecord(item['query_block'])) {
        const parsed = buildMysqlQueryBlock(
          item['query_block'],
          nextId,
          depth + 1
        );
        if (!parsed.ok) return parsed;
        subNodes.push(parsed.data);
      }
    }
  }

  return { ok: true, data: subNodes };
}

function buildMysqlTableNode(
  table: Record<string, unknown>,
  nextId: NextIdFn,
  depth: number
): AsyncResult<PlanNode, ParseError> {
  if (depth > MAX_EXPLAIN_DEPTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: `MySQL EXPLAIN plan exceeds maximum nesting depth (${MAX_EXPLAIN_DEPTH}).`,
      },
    };
  }

  const idRes = nextId();
  if (!idRes.ok) {
    return idRes;
  }

  const rawName = table['table_name'];
  const relation =
    typeof rawName === 'string' && rawName.trim() !== ''
      ? rawName.trim()
      : undefined;

  const nodeType = formatMysqlAccessType(table['access_type']);
  const costInfo = getMysqlCostInfo(table);

  const hasMariaAnalyze = hasNumericValue(table['r_rows']);
  const rowsExamined = hasNumericValue(table['rows_examined_per_scan'])
    ? toNonNegativeNumber(table['rows_examined_per_scan'])
    : toNonNegativeNumber(table['rows']);

  let estRows: number;
  let actualRows: number;
  let rowsRemoved: number | undefined;

  if (hasMariaAnalyze) {
    estRows = rowsExamined;
    actualRows = toNonNegativeNumber(table['r_rows']);
    if (hasNumericValue(table['r_filtered'])) {
      const rFiltered = Math.min(100, toNonNegativeNumber(table['r_filtered']));
      const removed = Math.round((actualRows * (100 - rFiltered)) / 100);
      rowsRemoved = removed > 0 ? removed : undefined;
    }
  } else {
    const filteredPct = hasNumericValue(table['filtered'])
      ? Math.min(100, toNonNegativeNumber(table['filtered']))
      : 100;
    const estimatedOutput = Math.round((rowsExamined * filteredPct) / 100);
    estRows = estimatedOutput;
    actualRows = estimatedOutput;
    rowsRemoved =
      rowsExamined > estimatedOutput
        ? Math.round(rowsExamined - estimatedOutput)
        : undefined;
  }

  let actualTimeMs = 0;
  if (hasNumericValue(table['r_total_time_ms'])) {
    actualTimeMs = toNonNegativeNumber(table['r_total_time_ms']);
  } else if (costInfo) {
    const readCost = toNonNegativeNumber(costInfo['read_cost']);
    const evalCost = toNonNegativeNumber(costInfo['eval_cost']);
    const combined = readCost + evalCost;
    actualTimeMs =
      combined > 0
        ? Math.round(combined * 100) / 100
        : toNonNegativeNumber(costInfo['prefix_cost']);
  }

  const subRes = collectAttachedSubqueries(table, nextId, depth);
  if (!subRes.ok) return subRes;

  const isEstimated = !hasNumericValue(table['r_total_time_ms']);

  return {
    ok: true,
    data: {
      id: idRes.data,
      nodeType,
      relation,
      dialect: 'mysql',
      isEstimated: isEstimated ? true : undefined,
      actualTimeMs,
      estRows,
      actualRows,
      rowsRemoved,
      bufferHits: 0,
      diskReads: 0,
      children: subRes.data,
    },
  };
}

function buildMysqlContainer(
  container: Record<string, unknown>,
  nextId: NextIdFn,
  depth: number
): AsyncResult<PlanNode, ParseError> {
  if (depth > MAX_EXPLAIN_DEPTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: `MySQL EXPLAIN plan exceeds maximum nesting depth (${MAX_EXPLAIN_DEPTH}).`,
      },
    };
  }

  const wrapSingleChild = (
    wrapperObj: Record<string, unknown>,
    wrapperName: string
  ): AsyncResult<PlanNode, ParseError> => {
    const idRes = nextId();
    if (!idRes.ok) return idRes;

    const childRes = buildMysqlContainer(wrapperObj, nextId, depth + 1);
    if (!childRes.ok) return childRes;

    const subRes = collectAttachedSubqueries(wrapperObj, nextId, depth);
    if (!subRes.ok) return subRes;

    const child = childRes.data;
    const costInfo = getMysqlCostInfo(wrapperObj);
    const extraSortCost = costInfo ? toNonNegativeNumber(costInfo['sort_cost']) : 0;
    const hasRuntime = hasNumericValue(wrapperObj['r_total_time_ms']);
    const actualTimeMs = hasRuntime
      ? toNonNegativeNumber(wrapperObj['r_total_time_ms'])
      : Math.round((child.actualTimeMs + extraSortCost) * 100) / 100;

    return {
      ok: true,
      data: {
        id: idRes.data,
        nodeType: wrapperName,
        dialect: 'mysql',
        isEstimated: !hasRuntime && child.isEstimated ? true : undefined,
        actualTimeMs,
        estRows: child.estRows,
        actualRows: child.actualRows,
        bufferHits: 0,
        diskReads: 0,
        children: [child, ...subRes.data],
      },
    };
  };

  if (isRecord(container['ordering_operation'])) {
    const op = container['ordering_operation'];
    const label =
      op['using_filesort'] === true ? 'Sort (Filesort)' : 'Ordering';
    return wrapSingleChild(op, label);
  }

  if (isRecord(container['grouping_operation'])) {
    return wrapSingleChild(container['grouping_operation'], 'Group / Aggregate');
  }

  if (isRecord(container['duplicates_removal'])) {
    return wrapSingleChild(container['duplicates_removal'], 'Distinct');
  }

  if (isRecord(container['union_result'])) {
    const union = container['union_result'];
    const specs = union['query_specifications'];
    const children: PlanNode[] = [];
    if (Array.isArray(specs)) {
      for (const spec of specs) {
        if (isRecord(spec) && isRecord(spec['query_block'])) {
          const parsed = buildMysqlQueryBlock(
            spec['query_block'],
            nextId,
            depth + 1
          );
          if (!parsed.ok) return parsed;
          children.push(parsed.data);
        }
      }
    }
    if (children.length === 0) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: 'MySQL union_result contains no valid query_specifications.',
        },
      };
    }

    const idRes = nextId();
    if (!idRes.ok) return idRes;

    const totalTime =
      Math.round(
        children.reduce((sum, c) => sum + c.actualTimeMs, 0) * 100
      ) / 100;

    return {
      ok: true,
      data: {
        id: idRes.data,
        nodeType: 'Union',
        dialect: 'mysql',
        isEstimated: children.every((c) => c.isEstimated) ? true : undefined,
        actualTimeMs: totalTime,
        estRows: children.reduce((sum, c) => sum + c.estRows, 0),
        actualRows: children.reduce((sum, c) => sum + c.actualRows, 0),
        bufferHits: 0,
        diskReads: 0,
        children,
      },
    };
  }

  if (Array.isArray(container['nested_loop'])) {
    const entries = container['nested_loop'];
    const children: PlanNode[] = [];

    for (const entry of entries) {
      if (!isRecord(entry)) continue;
      if (isRecord(entry['table'])) {
        const parsed = buildMysqlTableNode(entry['table'], nextId, depth + 1);
        if (!parsed.ok) return parsed;
        children.push(parsed.data);
      } else {
        const parsed = buildMysqlContainer(entry, nextId, depth + 1);
        if (!parsed.ok) return parsed;
        children.push(parsed.data);
      }
    }

    if (children.length === 0) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: 'MySQL nested_loop contains no valid table entries.',
        },
      };
    }

    if (children.length === 1) {
      return { ok: true, data: children[0] };
    }

    const idRes = nextId();
    if (!idRes.ok) return idRes;

    const totalTime =
      Math.round(
        children.reduce((sum, c) => sum + c.actualTimeMs, 0) * 100
      ) / 100;
    const outer = children[0];

    return {
      ok: true,
      data: {
        id: idRes.data,
        nodeType: 'Nested Loop',
        dialect: 'mysql',
        isEstimated: children.every((c) => c.isEstimated) ? true : undefined,
        actualTimeMs: totalTime,
        estRows: outer.estRows,
        actualRows: outer.actualRows,
        bufferHits: 0,
        diskReads: 0,
        children,
      },
    };
  }

  if (isRecord(container['table'])) {
    return buildMysqlTableNode(container['table'], nextId, depth);
  }

  return {
    ok: false,
    error: {
      code: 'INVALID_SCHEMA',
      message:
        'MySQL EXPLAIN query_block does not contain a supported execution plan node.',
    },
  };
}

function buildMysqlQueryBlock(
  block: Record<string, unknown>,
  nextId: NextIdFn,
  depth: number
): AsyncResult<PlanNode, ParseError> {
  const innerRes = buildMysqlContainer(block, nextId, depth);
  if (!innerRes.ok) return innerRes;

  const root = innerRes.data;
  const subRes = collectAttachedSubqueries(block, nextId, depth);
  if (!subRes.ok) return subRes;

  const costInfo = getMysqlCostInfo(block);
  const queryCost = costInfo ? toNonNegativeNumber(costInfo['query_cost']) : 0;
  const hasRuntime = hasNumericValue(block['r_total_time_ms']);
  const blockTime = hasRuntime
    ? toNonNegativeNumber(block['r_total_time_ms'])
    : Math.max(root.actualTimeMs, queryCost);

  return {
    ok: true,
    data: {
      ...root,
      isEstimated: hasRuntime ? undefined : root.isEstimated,
      actualTimeMs: Math.round(blockTime * 100) / 100,
      children:
        subRes.data.length > 0
          ? [...root.children, ...subRes.data]
          : root.children,
    },
  };
}

// ============================================================================
// 4. SQLite EXPLAIN QUERY PLAN (JSON rows & CLI text / tree output)
// ============================================================================

interface SqliteRawRow {
  rowKey: number;
  rawId: number;
  rawParent: number;
  detail: string;
}

const SQLITE_TEXT_KEYWORD_RE =
  /^(?:QUERY\s+PLAN\b|SCAN\b|SEARCH\b|USE\s+TEMP\s+B-TREE\b|COMPOUND\b|LEFT-MOST\s+SUBQUERY\b|CO-ROUTINE\b|MATERIALIZE\b|MULTI-INDEX\b|MERGE\b|UNION\b|EXCEPT\b|INTERSECT\b|SCALAR\s+SUBQUERY\b|CORRELATED\s+SCALAR\s+SUBQUERY\b|LIST\s+SUBQUERY\b)/i;

const SQLITE_TREE_PREFIX_RE =
  /^([|\u2502\s]*)(?:\|--|`--|\u251c\u2500\u2500|\u2514\u2500\u2500|\+-|\\-)\s*(.+)$/;
const SQLITE_TABULAR_ROW_RE =
  /^(\d+)(?:[ ]*\|[ ]*|\t+)(\d+)(?:[ ]*\|[ ]*|\t+)(\d+)(?:[ ]*\|[ ]*|\t+)(.+)$/;
const SQLITE_HEADER_LINE_RE =
  /^(?:QUERY[ ]+PLAN|id(?:[ ]*\|[ ]*|\t+)parent(?:[ ]*\|[ ]*|\t+)notused(?:[ ]*\|[ ]*|\t+)detail|selectid(?:[ ]*\|[ ]*|\t+)order(?:[ ]*\|[ ]*|\t+)from(?:[ ]*\|[ ]*|\t+)detail|[-+= \t|]+)$/i;

function isSqliteJsonRow(item: unknown): item is Record<string, unknown> {
  if (!isRecord(item) || typeof item['detail'] !== 'string') {
    return false;
  }
  const hasModernCols =
    hasNumericValue(item['id']) && hasNumericValue(item['parent']);
  const hasLegacyCols =
    hasNumericValue(item['selectid']) && hasNumericValue(item['from']);
  return (
    hasModernCols ||
    hasLegacyCols ||
    SQLITE_TEXT_KEYWORD_RE.test(item['detail'].trim())
  );
}

function isSqliteJsonArray(value: unknown): value is Record<string, unknown>[] {
  if (!Array.isArray(value) || value.length === 0) {
    return false;
  }
  return value.every(isSqliteJsonRow);
}

function looksLikeSqliteExplainText(raw: string): boolean {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return false;
  }

  let matchedSignals = 0;
  for (const line of lines.slice(0, 20)) {
    if (SQLITE_HEADER_LINE_RE.test(line)) {
      if (/^QUERY\s+PLAN$/i.test(line) || /notused/i.test(line)) {
        matchedSignals += 2;
      }
      continue;
    }
    if (SQLITE_TABULAR_ROW_RE.test(line)) {
      const m = line.match(SQLITE_TABULAR_ROW_RE);
      if (m && SQLITE_TEXT_KEYWORD_RE.test(m[4].trim())) {
        matchedSignals += 2;
      }
      continue;
    }
    const treeMatch = line.match(SQLITE_TREE_PREFIX_RE);
    if (treeMatch && SQLITE_TEXT_KEYWORD_RE.test(treeMatch[2].trim())) {
      matchedSignals += 2;
      continue;
    }
    if (SQLITE_TEXT_KEYWORD_RE.test(line)) {
      matchedSignals += 1;
    }
  }

  return matchedSignals >= 1;
}

function extractSqliteRelation(afterVerb: string): string | undefined {
  const cleaned = afterVerb.trim().replace(/^TABLE\s+/i, '');
  if (
    /^(?:SUBQUERY|CONSTANT\s+ROW|MATERIALIZE|CO-ROUTINE)\b/i.test(cleaned)
  ) {
    return undefined;
  }
  const match = cleaned.match(/^["`\[]?([\w.-]+)["`\]]?/);
  const name = match?.[1]?.trim();
  return name ? name.slice(0, 256) : undefined;
}

function classifySqliteDetail(rawDetail: string): {
  nodeType: string;
  relation?: string;
} {
  const detail = rawDetail.trim().replace(/\s+/g, ' ');

  if (/^SCAN\b/i.test(detail)) {
    const rest = detail.slice(4).trim();
    const relation = extractSqliteRelation(rest);

    if (/\bUSING\s+AUTOMATIC\b/i.test(rest)) {
      return { nodeType: 'Automatic Index Scan', relation };
    }
    if (/\bUSING\s+COVERING\s+INDEX\b/i.test(rest)) {
      return { nodeType: 'Covering Index Scan', relation };
    }
    if (
      /\bUSING\s+(?:INTEGER\s+PRIMARY\s+KEY|PRIMARY\s+KEY|INDEX)\b/i.test(rest)
    ) {
      return { nodeType: 'Index Scan', relation };
    }
    if (!relation) {
      return { nodeType: detail.slice(0, 128) };
    }
    return { nodeType: 'Full Table Scan (SQLite)', relation };
  }

  if (/^SEARCH\b/i.test(detail)) {
    const rest = detail.slice(6).trim();
    const relation = extractSqliteRelation(rest);

    if (/\bUSING\s+AUTOMATIC\b/i.test(rest)) {
      return { nodeType: 'Automatic Index Scan', relation };
    }
    if (/\bUSING\s+COVERING\s+INDEX\b/i.test(rest)) {
      return { nodeType: 'Covering Index Search', relation };
    }
    if (/\bUSING\s+(?:INTEGER\s+PRIMARY\s+KEY|PRIMARY\s+KEY)\b/i.test(rest)) {
      return { nodeType: 'Primary Key Search', relation };
    }
    if (/\bUSING\s+INDEX\b/i.test(rest)) {
      return { nodeType: 'Index Search', relation };
    }
    return { nodeType: 'Table Search (SQLite)', relation };
  }

  const tempBtreeMatch = detail.match(/^USE\s+TEMP\s+B-TREE\s+FOR\s+(.+)$/i);
  if (tempBtreeMatch) {
    const purpose = tempBtreeMatch[1].trim();
    const label = /ORDER\s+BY/i.test(purpose)
      ? `Temp B-Tree Sort (${purpose})`
      : `Temp B-Tree (${purpose})`;
    return { nodeType: label.slice(0, 128) };
  }

  return { nodeType: detail.slice(0, 128) || 'SQLite Step' };
}

function buildSqliteTreeFromRows(
  rows: SqliteRawRow[]
): AsyncResult<PlanNode, ParseError> {
  if (rows.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'SQLite EXPLAIN QUERY PLAN contains no plan steps.',
      },
    };
  }

  if (rows.length > MAX_PLAN_NODES) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: `SQLite EXPLAIN QUERY PLAN exceeds the ${MAX_PLAN_NODES.toLocaleString('en-US')}-node limit.`,
      },
    };
  }

  // Map rawId -> first matching rowKey when rawIds are distinct (> 0)
  const idToRowKey = new Map<number, number>();
  for (const row of rows) {
    if (row.rawId > 0 && !idToRowKey.has(row.rawId)) {
      idToRowKey.set(row.rawId, row.rowKey);
    }
  }

  const childrenByParentKey = new Map<number, SqliteRawRow[]>();
  const topLevelRows: SqliteRawRow[] = [];

  for (const row of rows) {
    const parentKey =
      row.rawParent > 0 ? idToRowKey.get(row.rawParent) : undefined;
    if (parentKey !== undefined && parentKey !== row.rowKey) {
      const bucket = childrenByParentKey.get(parentKey);
      if (bucket) {
        bucket.push(row);
      } else {
        childrenByParentKey.set(parentKey, [row]);
      }
    } else {
      topLevelRows.push(row);
    }
  }

  if (topLevelRows.length === 0) {
    topLevelRows.push(rows[0]);
  }

  const nextId = createIdGenerator();
  const visited = new Set<number>();

  const buildNode = (
    row: SqliteRawRow,
    depth: number
  ): AsyncResult<PlanNode, ParseError> => {
    if (depth > MAX_EXPLAIN_DEPTH) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: `SQLite EXPLAIN QUERY PLAN exceeds maximum nesting depth of ${MAX_EXPLAIN_DEPTH}.`,
        },
      };
    }

    if (visited.has(row.rowKey)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: 'SQLite EXPLAIN QUERY PLAN contains a cyclic parent reference.',
        },
      };
    }
    visited.add(row.rowKey);

    const idRes = nextId();
    if (!idRes.ok) {
      return idRes;
    }

    const { nodeType, relation } = classifySqliteDetail(row.detail);
    const childRows = (childrenByParentKey.get(row.rowKey) ?? []).slice(0, 64);
    const children: PlanNode[] = [];

    for (const childRow of childRows) {
      const childRes = buildNode(childRow, depth + 1);
      if (!childRes.ok) {
        return childRes;
      }
      children.push(childRes.data);
    }

    return {
      ok: true,
      data: {
        id: idRes.data,
        nodeType,
        ...(relation ? { relation } : {}),
        dialect: 'sqlite',
        isEstimated: true,
        actualTimeMs: 0,
        estRows: 0,
        actualRows: 0,
        bufferHits: 0,
        diskReads: 0,
        children,
      },
    };
  };

  if (topLevelRows.length === 1) {
    return buildNode(topLevelRows[0], 1);
  }

  const rootIdRes = nextId();
  if (!rootIdRes.ok) {
    return rootIdRes;
  }

  const rootChildren: PlanNode[] = [];
  for (const row of topLevelRows.slice(0, 64)) {
    const childRes = buildNode(row, 2);
    if (!childRes.ok) {
      return childRes;
    }
    rootChildren.push(childRes.data);
  }

  return {
    ok: true,
    data: {
      id: rootIdRes.data,
      nodeType: 'QUERY PLAN',
      dialect: 'sqlite',
      isEstimated: true,
      actualTimeMs: 0,
      estRows: 0,
      actualRows: 0,
      bufferHits: 0,
      diskReads: 0,
      children: rootChildren,
    },
  };
}

function parseSqliteJsonRows(
  rawRows: Record<string, unknown>[]
): AsyncResult<PlanNode, ParseError> {
  const rows: SqliteRawRow[] = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const item = rawRows[i];
    const detail =
      typeof item['detail'] === 'string' ? item['detail'].trim() : '';
    if (!detail) {
      continue;
    }
    const rawId = hasNumericValue(item['id'])
      ? Math.round(toNonNegativeNumber(item['id']))
      : i + 1;
    const rawParent = hasNumericValue(item['parent'])
      ? Math.round(toNonNegativeNumber(item['parent']))
      : 0;

    rows.push({
      rowKey: i + 1,
      rawId,
      rawParent,
      detail,
    });
  }

  return buildSqliteTreeFromRows(rows);
}

function parseSqliteText(raw: string): AsyncResult<PlanNode, ParseError> {
  const rawLines = raw.split(/\r?\n/);
  const rows: SqliteRawRow[] = [];
  const indentStack: Array<{ indent: number; rawId: number }> = [];
  let seq = 0;

  for (const originalLine of rawLines) {
    const line = originalLine.replace(/\r$/, '');
    const trimmed = line.trim();
    if (!trimmed || SQLITE_HEADER_LINE_RE.test(trimmed)) {
      continue;
    }

    const tabMatch = trimmed.match(SQLITE_TABULAR_ROW_RE);
    if (tabMatch) {
      seq += 1;
      rows.push({
        rowKey: seq,
        rawId: Number(tabMatch[1]),
        rawParent: Number(tabMatch[2]),
        detail: tabMatch[4].trim(),
      });
      continue;
    }

    const treeMatch = line.match(SQLITE_TREE_PREFIX_RE);
    if (treeMatch) {
      const prefixLen = treeMatch[1].length;
      const detail = treeMatch[2].trim();
      if (!detail) continue;

      while (
        indentStack.length > 0 &&
        indentStack[indentStack.length - 1].indent >= prefixLen
      ) {
        indentStack.pop();
      }

      seq += 1;
      const rawParent =
        indentStack.length > 0
          ? indentStack[indentStack.length - 1].rawId
          : 0;
      rows.push({
        rowKey: seq,
        rawId: seq,
        rawParent,
        detail,
      });
      indentStack.push({ indent: prefixLen, rawId: seq });
      continue;
    }

    if (SQLITE_TEXT_KEYWORD_RE.test(trimmed)) {
      seq += 1;
      rows.push({
        rowKey: seq,
        rawId: seq,
        rawParent: 0,
        detail: trimmed,
      });
    }
  }

  return buildSqliteTreeFromRows(rows);
}

// ============================================================================
// 5. Unified Multi-DB Entrypoint
// ============================================================================

export function detectExplainDialect(
  plan: PlanNode
): SqlExplainDialect {
  if (plan.dialect) {
    return plan.dialect;
  }
  const lower = plan.nodeType.toLowerCase();
  if (
    lower.includes('(sqlite)') ||
    lower === 'query plan' ||
    lower.includes('temp b-tree') ||
    lower === 'automatic index scan'
  ) {
    return 'sqlite';
  }
  if (
    lower.includes('(all)') ||
    lower.includes('(index)') ||
    lower.includes('filesort') ||
    lower.includes('index lookup (') ||
    lower.includes('index range scan (')
  ) {
    return 'mysql';
  }
  if (
    lower.includes('clustered index') ||
    lower === 'table scan' ||
    lower.includes('hash match') ||
    lower.includes('nested loops')
  ) {
    return 'sqlserver';
  }
  return 'postgresql';
}

export function parseExplain(
  rawInput: unknown
): AsyncResult<PlanNode, ParseError> {
  let parsed: unknown = rawInput;

  if (typeof rawInput === 'string') {
    const cleaned = stripBom(rawInput);
    const trimmed = cleaned.trim();

    if (trimmed === '') {
      return {
        ok: false,
        error: {
          code: 'EMPTY_INPUT',
          message: 'EXPLAIN input is empty.',
        },
      };
    }

    if (
      cleaned.length > MAX_EXPLAIN_BYTES ||
      textEncoder.encode(cleaned).byteLength > MAX_EXPLAIN_BYTES
    ) {
      return {
        ok: false,
        error: {
          code: 'TOO_LARGE',
          message: 'EXPLAIN plan exceeds the 5 MB limit.',
        },
      };
    }

    // Auto-detect SQL Server Showplan XML (.sqlplan / SET STATISTICS XML ON)
    if (trimmed.startsWith('<')) {
      return parseSqlServerXml(trimmed);
    }

    try {
      parsed = JSON.parse(trimmed);
    } catch {
      // Auto-detect SQLite EXPLAIN QUERY PLAN text/tree output
      if (looksLikeSqliteExplainText(trimmed)) {
        return parseSqliteText(trimmed);
      }
      return {
        ok: false,
        error: {
          code: 'INVALID_JSON',
          message:
            'EXPLAIN input is not valid JSON, SQL Server Showplan XML, or SQLite EXPLAIN QUERY PLAN text.',
        },
      };
    }
  }

  if (Array.isArray(parsed) && parsed.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'EXPLAIN JSON array is empty.',
      },
    };
  }

  // Auto-detect SQLite EXPLAIN QUERY PLAN JSON rows
  if (isSqliteJsonArray(parsed)) {
    return parseSqliteJsonRows(parsed);
  }

  // Auto-detect MySQL / MariaDB EXPLAIN FORMAT=JSON
  if (isRecord(parsed) && isRecord(parsed['query_block'])) {
    return buildMysqlQueryBlock(parsed['query_block'], createIdGenerator(), 1);
  }

  // PostgreSQL EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
  const rootEnvelope = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!isRecord(rootEnvelope) || !isRecord(rootEnvelope['Plan'])) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message:
          'Unsupported SQL plan structure. Expected PostgreSQL EXPLAIN JSON, MySQL EXPLAIN FORMAT=JSON, SQL Server .sqlplan XML, or SQLite EXPLAIN QUERY PLAN.',
      },
    };
  }

  return buildPostgresPlanNode(rootEnvelope['Plan'], createIdGenerator(), 1);
}
