import {
  REPO_ROOT,
  draftEarsSpecWithGemini,
  loadDotEnvIfPresent,
  runGeminiPrReview,
  runStaticSpecAndCodeAudit
} from './gemini-agent.mjs';

loadDotEnvIfPresent(REPO_ROOT);

const TOOLS = [
  {
    name: 'gemini_health_check',
    description:
      'Checks Gemini Core Agent status, active GEMINI_MODEL, API key readiness, and .kiro/ EARS requirement traceability.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'gemini_architect_spec',
    description:
      'Uses Google Gemini (gemini-2.5-pro) to draft Kiro EARS requirements.md, design.md, and tasks.md for a new feature.',
    inputSchema: {
      type: 'object',
      properties: {
        featureTitle: { type: 'string', description: 'Short feature name' },
        userRequest: { type: 'string', description: 'Plain-English business goal' }
      },
      required: ['featureTitle', 'userRequest']
    }
  },
  {
    name: 'gemini_pr_code_reviewer',
    description:
      'Reviews the repository git diff against .kiro/specs/ and .kiro/steering/ using Google Gemini and static purity checks.',
    inputSchema: {
      type: 'object',
      properties: {
        focus: { type: 'string', description: 'Optional review focus area' }
      }
    }
  },
  {
    name: 'gemini_explain_lifecycle',
    description:
      'Summarizes the 4-stage Kiro + Gemini PR-to-Production CI/CD status for standup-blocker-tracker.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

async function handleRpcRequest(msg) {
  const { id, method, params } = msg;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'gemini-core', version: '1.0.0' }
      }
    };
  }

  if (method === 'notifications/initialized') {
    return null; // notifications do not send a response
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === 'gemini_health_check') {
        const audit = runStaticSpecAndCodeAudit(REPO_ROOT);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(
                  {
                    status: 'online',
                    coreAgent: 'gemini-core',
                    model: process.env.GEMINI_MODEL || 'gemini-2.5-pro',
                    liveGeminiApiEnabled: Boolean(process.env.GEMINI_API_KEY),
                    earsSpecGatePassed: audit.passed,
                    verifiedRequirements: audit.verifiedReqs
                  },
                  null,
                  2
                )
              }
            ]
          }
        };
      }

      if (toolName === 'gemini_architect_spec') {
        const drafted = await draftEarsSpecWithGemini({
          featureTitle: args.featureTitle || 'New Feature',
          userRequest: args.userRequest || ''
        });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: `[Mode: ${drafted.mode}]\n\n${drafted.content}` }]
          }
        };
      }

      if (toolName === 'gemini_pr_code_reviewer') {
        const review = await runGeminiPrReview({ focus: args.focus || 'Kiro IDE PR check' });
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [{ type: 'text', text: review.markdownReport }]
          }
        };
      }

      if (toolName === 'gemini_explain_lifecycle') {
        const audit = runStaticSpecAndCodeAudit(REPO_ROOT);
        return {
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text:
                  `Repository: kaunainbaig-alt/standup-blocker-tracker\n` +
                  `Core Agent: Gemini (${process.env.GEMINI_MODEL || 'gemini-2.5-pro'})\n` +
                  `Verified EARS Requirements: ${audit.verifiedReqs.join(', ')}\n` +
                  `Pipeline Stages: 1) Kiro Spec & Unit Tests -> 2) Gemini PR Review -> 3) Ephemeral Staging Smoke -> 4) Production Release`
              }
            ]
          }
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: `Gemini MCP Error: ${err.message}` }]
        }
      };
    }
  }

  if (id !== undefined) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    };
  }
  return null;
}

// Supports standard MCP newline-delimited JSON-RPC 2.0 over stdio
let useContentLengthFraming = false;
let buffer = '';

function writeResponse(respObj) {
  if (!respObj) return;
  const json = JSON.stringify(respObj);
  if (useContentLengthFraming) {
    const byteLen = Buffer.byteLength(json, 'utf8');
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

process.stdin.setEncoding('utf8');
process.stdin.on('data', async (chunk) => {
  buffer += chunk;

  while (buffer.length > 0) {
    if (buffer.startsWith('Content-Length:')) {
      useContentLengthFraming = true;
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) break;
      const match = /Content-Length:\s*(\d+)/i.exec(buffer.slice(0, headerEnd));
      const len = match ? Number(match[1]) : 0;
      const bodyStart = headerEnd + 4;
      if (Buffer.byteLength(buffer.slice(bodyStart), 'utf8') < len) break;
      const bodyBuf = Buffer.from(buffer.slice(bodyStart), 'utf8');
      const jsonStr = bodyBuf.subarray(0, len).toString('utf8');
      buffer = bodyBuf.subarray(len).toString('utf8');
      const resp = await handleRpcRequest(JSON.parse(jsonStr));
      writeResponse(resp);
    } else {
      const nlIdx = buffer.indexOf('\n');
      if (nlIdx === -1) break;
      const line = buffer.slice(0, nlIdx).trim();
      buffer = buffer.slice(nlIdx + 1);
      if (!line) continue;
      const resp = await handleRpcRequest(JSON.parse(line));
      writeResponse(resp);
    }
  }
});
