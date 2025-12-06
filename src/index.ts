#!/usr/bin/env node

/**
 * Roblox Inspector MCP Server
 *
 * A read-only MCP server for inspecting Roblox Studio properties, paths, and objects.
 * This server does NOT provide script access - it's specifically for:
 * - Getting instance properties and paths
 * - Searching for objects by name, class, or property
 * - Inspecting UI elements, models, and hard-coded values
 * - Navigating the game hierarchy
 *
 * Usage:
 *   npx roblox-inspector-mcp
 *
 * Or add to your MCP configuration:
 *   "roblox-inspector": {
 *     "command": "npx",
 *     "args": ["-y", "roblox-inspector-mcp"]
 *   }
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';
import { createHttpServer } from './http-server.js';
import { RobloxInspectorTools } from './tools/index.js';
import { BridgeService } from './bridge-service.js';

class RobloxInspectorMCPServer {
  private server: Server;
  private tools: RobloxInspectorTools;
  private bridge: BridgeService;

  constructor() {
    this.server = new Server(
      {
        name: 'roblox-inspector-mcp',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.bridge = new BridgeService();
    this.tools = new RobloxInspectorTools(this.bridge);
    this.setupToolHandlers();
  }

  private setupToolHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          // Hierarchy & Navigation Tools
          {
            name: 'get_file_tree',
            description: 'Get complete hierarchy of the Roblox Studio project with models, folders, and UI elements',
            inputSchema: {
              type: 'object',
              properties: {
                path: {
                  type: 'string',
                  description: 'Optional path to start from (defaults to workspace root)',
                  default: ''
                }
              }
            }
          },
          {
            name: 'get_project_structure',
            description: 'Get complete game hierarchy. Use maxDepth parameter (default: 3) to explore deeper levels. Set higher values like 5-10 for comprehensive exploration of models, UI, and parts',
            inputSchema: {
              type: 'object',
              properties: {
                path: {
                  type: 'string',
                  description: 'Optional path to start from (defaults to workspace root)',
                  default: ''
                },
                maxDepth: {
                  type: 'number',
                  description: 'Maximum depth to traverse (default: 3). Use 5-10 for thorough exploration',
                  default: 3
                }
              }
            }
          },
          {
            name: 'get_instance_children',
            description: 'Get child objects and their types for navigation',
            inputSchema: {
              type: 'object',
              properties: {
                instancePath: {
                  type: 'string',
                  description: 'Path to the parent instance'
                }
              },
              required: ['instancePath']
            }
          },
          // Search Tools
          {
            name: 'search_files',
            description: 'Find instances by name or type patterns',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query (name or type pattern)'
                },
                searchType: {
                  type: 'string',
                  enum: ['name', 'type'],
                  description: 'Type of search to perform',
                  default: 'name'
                }
              },
              required: ['query']
            }
          },
          {
            name: 'search_objects',
            description: 'Find instances by name, class, or properties',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query'
                },
                searchType: {
                  type: 'string',
                  enum: ['name', 'class', 'property'],
                  description: 'Type of search to perform',
                  default: 'name'
                },
                propertyName: {
                  type: 'string',
                  description: 'Property name when searchType is "property"'
                }
              },
              required: ['query']
            }
          },
          {
            name: 'search_by_property',
            description: 'Find objects with specific property values (e.g., find all parts with Transparency = 0.5)',
            inputSchema: {
              type: 'object',
              properties: {
                propertyName: {
                  type: 'string',
                  description: 'Name of the property to search'
                },
                propertyValue: {
                  type: 'string',
                  description: 'Value to search for'
                }
              },
              required: ['propertyName', 'propertyValue']
            }
          },
          // Property Inspection Tools
          {
            name: 'get_instance_properties',
            description: 'Get all properties of a specific instance (Position, Size, Color, etc.)',
            inputSchema: {
              type: 'object',
              properties: {
                instancePath: {
                  type: 'string',
                  description: 'Path to the instance'
                }
              },
              required: ['instancePath']
            }
          },
          {
            name: 'mass_get_property',
            description: 'Get the same property from multiple instances at once',
            inputSchema: {
              type: 'object',
              properties: {
                paths: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Array of instance paths to read from'
                },
                propertyName: {
                  type: 'string',
                  description: 'Name of the property to get'
                }
              },
              required: ['paths', 'propertyName']
            }
          },
          // Attribute Inspection Tools
          {
            name: 'get_attribute',
            description: 'Get a single attribute value from an instance',
            inputSchema: {
              type: 'object',
              properties: {
                instancePath: {
                  type: 'string',
                  description: 'Path to the instance'
                },
                attributeName: {
                  type: 'string',
                  description: 'Name of the attribute to get'
                }
              },
              required: ['instancePath', 'attributeName']
            }
          },
          {
            name: 'get_attributes',
            description: 'Get all attributes on an instance',
            inputSchema: {
              type: 'object',
              properties: {
                instancePath: {
                  type: 'string',
                  description: 'Path to the instance'
                }
              },
              required: ['instancePath']
            }
          },
          // Tag Inspection Tools
          {
            name: 'get_tags',
            description: 'Get all tags on an instance',
            inputSchema: {
              type: 'object',
              properties: {
                instancePath: {
                  type: 'string',
                  description: 'Path to the instance'
                }
              },
              required: ['instancePath']
            }
          },
          {
            name: 'get_tagged',
            description: 'Get all instances with a specific tag',
            inputSchema: {
              type: 'object',
              properties: {
                tagName: {
                  type: 'string',
                  description: 'Name of the tag to search for'
                }
              },
              required: ['tagName']
            }
          },
          // Studio Context Tools
          {
            name: 'get_place_info',
            description: 'Get place ID, name, and game settings',
            inputSchema: {
              type: 'object',
              properties: {}
            }
          },
          {
            name: 'get_services',
            description: 'Get available Roblox services and their children',
            inputSchema: {
              type: 'object',
              properties: {
                serviceName: {
                  type: 'string',
                  description: 'Optional specific service name to query'
                }
              }
            }
          },
          {
            name: 'get_class_info',
            description: 'Get available properties/methods for Roblox classes',
            inputSchema: {
              type: 'object',
              properties: {
                className: {
                  type: 'string',
                  description: 'Roblox class name (e.g., "Part", "Frame", "TextLabel")'
                }
              },
              required: ['className']
            }
          }
        ]
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          // Hierarchy & Navigation Tools
          case 'get_file_tree':
            return await this.tools.getFileTree((args as any)?.path || '');
          case 'get_project_structure':
            return await this.tools.getProjectStructure((args as any)?.path, (args as any)?.maxDepth);
          case 'get_instance_children':
            return await this.tools.getInstanceChildren((args as any)?.instancePath as string);

          // Search Tools
          case 'search_files':
            return await this.tools.searchFiles((args as any)?.query as string, (args as any)?.searchType || 'name');
          case 'search_objects':
            return await this.tools.searchObjects((args as any)?.query as string, (args as any)?.searchType || 'name', (args as any)?.propertyName);
          case 'search_by_property':
            return await this.tools.searchByProperty((args as any)?.propertyName as string, (args as any)?.propertyValue as string);

          // Property Inspection Tools
          case 'get_instance_properties':
            return await this.tools.getInstanceProperties((args as any)?.instancePath as string);
          case 'mass_get_property':
            return await this.tools.massGetProperty((args as any)?.paths as string[], (args as any)?.propertyName as string);

          // Attribute Inspection Tools
          case 'get_attribute':
            return await this.tools.getAttribute((args as any)?.instancePath as string, (args as any)?.attributeName as string);
          case 'get_attributes':
            return await this.tools.getAttributes((args as any)?.instancePath as string);

          // Tag Inspection Tools
          case 'get_tags':
            return await this.tools.getTags((args as any)?.instancePath as string);
          case 'get_tagged':
            return await this.tools.getTagged((args as any)?.tagName as string);

          // Studio Context Tools
          case 'get_place_info':
            return await this.tools.getPlaceInfo();
          case 'get_services':
            return await this.tools.getServices((args as any)?.serviceName);
          case 'get_class_info':
            return await this.tools.getClassInfo((args as any)?.className as string);

          default:
            throw new McpError(
              ErrorCode.MethodNotFound,
              `Unknown tool: ${name}`
            );
        }
      } catch (error) {
        throw new McpError(
          ErrorCode.InternalError,
          `Tool execution failed: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    });
  }

  async run() {
    const port = process.env.ROBLOX_STUDIO_PORT ? parseInt(process.env.ROBLOX_STUDIO_PORT) : 3002;
    const host = process.env.ROBLOX_STUDIO_HOST || '0.0.0.0';
    const httpServer = createHttpServer(this.tools, this.bridge);

    await new Promise<void>((resolve) => {
      httpServer.listen(port, host, () => {
        console.error(`HTTP server listening on ${host}:${port} for Studio plugin`);
        resolve();
      });
    });

    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Roblox Inspector MCP server running on stdio');

    (httpServer as any).setMCPServerActive(true);
    console.error('MCP server marked as active');

    console.error('Waiting for Studio plugin to connect...');

    setInterval(() => {
      const pluginConnected = (httpServer as any).isPluginConnected();
      const mcpActive = (httpServer as any).isMCPServerActive();

      if (pluginConnected && mcpActive) {
        // All connected
      } else if (pluginConnected && !mcpActive) {
        console.error('Studio plugin connected, but MCP server inactive');
      } else if (!pluginConnected && mcpActive) {
        console.error('MCP server active, waiting for Studio plugin...');
      } else {
        console.error('Waiting for connections...');
      }
    }, 5000);

    setInterval(() => {
      this.bridge.cleanupOldRequests();
    }, 5000);
  }
}

const server = new RobloxInspectorMCPServer();
server.run().catch((error) => {
  console.error('Server failed to start:', error);
  process.exit(1);
});
