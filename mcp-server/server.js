const readline = require("node:readline");
const fs = require("node:fs");
const path = require("node:path");

const lectures = JSON.parse(
  fs.readFileSync(path.join(__dirname, "lectures.json"), "utf8")
);
const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity
});
rl.on("line", (line) => {
  console.error("got:", line);

  const message = JSON.parse(line);

  if (message.method === "initialize") {
    const response = {
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: message.params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: {
          name: "lectures",
          version: "0.1.0"
        }
      }
    };

    console.log(JSON.stringify(response));
  }

  if (message.method === "tools/list") {
    const response = {
      jsonrpc: "2.0",
      id: message.id,
      result: {
        tools: [
          {
            name: "find_lecture",
            description:
              "Return the title and topics of a course lecture by its number, 1 to 10. Use when asked what a specific lecture covers.",
            inputSchema: {
              type: "object",
              properties: {
                number: {
                  type: "integer",
                  description: "Lecture number, 1 to 10"
                }
              },
              required: ["number"]
            }
          },
          {
            name: "search_lectures",
            description:
              "Search course lectures by a keyword in their titles or topics. Use when asked which lectures cover a subject. Returns matching lecture numbers, titles and topics.",
            inputSchema: {
              type: "object",
              properties: {
                query: {
                  type: "string",
                  description: "Keyword to search for in lecture titles and topics"
                }
              },
              required: ["query"]
            }
          }
        ]
      }
    };

    console.log(JSON.stringify(response));
  }

  if (message.method === "tools/call") {
    const toolName = message.params.name;
    const args = message.params.arguments;
    let text;
    let isError = false;

    if (toolName === "find_lecture") {
      const lecture = lectures.find(
        (lecture) => lecture.number === args.number
      );

      if (!lecture) {
        text = `There is no lecture ${args.number}. The course has lectures 1 to 10.`;
        isError = true;
      } else {
        text = `Lecture ${lecture.number}: ${lecture.title}. Topics: ${lecture.topics}`;
      }

    } else if (toolName === "search_lectures") {
      const query = args.query.toLowerCase();

      const matches = lectures.filter((lecture) =>
        `${lecture.title} ${lecture.topics}`
          .toLowerCase()
          .includes(query)
      );

      text = matches.length > 0
        ? matches.map((lecture) =>
            `Lecture ${lecture.number}: ${lecture.title}. Topics: ${lecture.topics}`
          ).join("\n")
        : `No lectures match "${args.query}".`;
    } else {
      console.log(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        error: {
          code: -32602,
          message: `Unknown tool: ${toolName}`
        }
      }));
      return;
    }

    console.log(JSON.stringify({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        content: [{ type: "text", text }],
        isError: isError
      }
    }));
  }

  if (Object.hasOwn(message, "id") &&
    !["initialize", "tools/list", "tools/call"].includes(message.method)
  ) {
    console.log(JSON.stringify({
      jsonrpc: "2.0",
      id: message.id,
      error: {
        code: -32601,
        message: `Unknown method: ${message.method}`
      }
    }));
  }

});