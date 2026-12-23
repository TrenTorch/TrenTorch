# Tool Calling, Validation and Retrieval

A tool is a function the model may ask the program to run. The model does not run it. It writes a request: a tool name and arguments, usually as JSON. The program has to find that request in the text, check it, fix small mistakes, run it safely, keep its output short, and show the model only the tools that matter. Each step is a boundary where bad input can get in.

## Finding the call in model text

Models are not JSON printers. The call may sit inside friendly prose or a code fence, and some APIs send the arguments as a JSON string inside JSON. A regular expression cannot reliably match nested braces. A better method asks a real JSON decoder to parse at every `{` until one parse gives an object with a string `name` and an `arguments` field that is a dictionary or a string.

Take the text `Sure! {"name": "get_weather", "arguments": "{\"city\": \"Pune\"}"}`. The first brace starts a valid object, with a string name and a string argument. The parser accepts it and then decodes the inner string as a second step.

_Practice:_ [Tool-Call Parsing](problem:agentic-parse-tool-call)

## Checking arguments against a schema

Every tool publishes a **schema**: which arguments are required, their types, and any allowed values or number limits. The model reads the schema but may not follow it. The executor must check the arguments before any side effect runs. The error messages matter, because they go back to the model so it can repair its call. A missing required key, an unknown key, a wrong type, a value outside `enum`, and a number outside `minimum` and `maximum` each deserve their own message.

_Practice:_ [Argument Schema Validation](problem:agentic-validate-tool-arguments)

## Coercion and defaults

Models often write `"3"` for an integer or `"true"` for a boolean. Rejecting every such call wastes a round trip. Accepting anything risks silent bugs. The middle path is **coercion**: convert a value only when its meaning is unambiguous, leave other values alone so validation can report them, and fill in defaults for omitted optional arguments. Log every coercion. A pattern of coercions usually means the tool's description is unclear.

_Practice:_ [Argument Coercion & Defaults](problem:agentic-argument-coercion)

## A registry that never crashes

The **registry** maps tool names to functions and describes them to the model. Model Context Protocol (MCP) follows the same idea over a wire: a server lists its tools and a client calls them by name. A dispatcher must handle two normal events. An unknown name is common, because models invent tools. A tool may raise an exception. Both should return a structured error, not crash the agent.

```python
def call(registry, name, args):
    if name not in registry:
        return {"status": "error", "message": "unknown tool"}
    try:
        return {"status": "ok", "result": registry[name](**args)}
    except Exception as exc:
        return {"status": "error", "message": str(exc)}
```

_Practice:_ [Tool Registry & Dispatch](problem:agentic-tool-registry-dispatch)

## Keeping tool output small

A tool can return a huge page or log. Pasting all of it wastes tokens and pushes out the instructions. Truncate to a budget of $B$ tokens (the pieces of text a model counts). Keep the head, $h = \lfloor B\rho \rfloor$ tokens, and the tail, $B - h$ tokens, and mark the gap. The tail matters: a log's error is usually at the end.

Worked example. The output has 25 tokens, the budget is 10, and $\rho = 0.6$. So $h = 6$ and the tail is 4. The kept tokens are `t0` to `t5`, then `[... 15 tokens omitted ...]`, then `t21` to `t24`. The note tells the model that text is missing, and that it can ask for the middle.

_Practice:_ [Tool Output Truncation](problem:agentic-truncate-tool-output)

## Choosing which tools to show

An agent with hundreds of tools cannot put every description in the prompt. **Tool retrieval** ranks the tools against the request and shows only the top few. TF-IDF is a strong, cheap baseline. A word's weight is $\text{idf}(w) = \ln\frac{N+1}{\text{df}(w)+1} + 1$, where $N$ is the number of tools and $\text{df}$ counts the tools that contain the word. Rare words weigh more. The score is the cosine similarity between the request vector and each description vector, which measures the angle between them.

Worked example with three tools: weather (`get weather forecast for a city`), invoice (`send invoice to a customer`), and customer (`get customer data`). The request `weather forecast` gives weather a score of 0.6228. The other two score 0.0, since they share no word with the request.

_Practice:_ [Tool Retrieval](problem:agentic-tool-selection)

## Common mistakes

- **Matching braces with a regex.** Nested JSON breaks it. Ask a real JSON decoder to parse at each `{`.
- **Validating after the side effect.** A charge may already be made. Validate every argument before the tool runs.
- **Coercing ambiguous values.** Guessing hides bugs. Coerce only clear cases, and log each one.
- **Letting a tool exception crash the loop.** Return a structured error the model can read.
- **Cutting only the end of long output.** The start is often missing context. Keep head and tail, with a marker.

## Check yourself

1. Why does a JSON decoder work better than a regular expression for finding a tool call?
2. Why must validation run before the tool, not after?
3. A model sends `"3"` for an integer field. What should coercion do, and what should it log?
4. Output has 40 tokens, the budget is 10, and $\rho = 0.5$. How many tokens are kept from the head and from the tail, and how many are omitted?
5. Why does TF-IDF give a rare word like `invoice` more weight than a common word like `get`?

<details class="answers">
<summary>Show answers</summary>

1. Nested braces and escaped quotes make regular expressions unreliable. A decoder checks the real JSON grammar and rejects anything that is not valid.
2. Validation is there to stop bad calls before side effects. After a tool runs, its effect may already have happened.
3. Convert `"3"` to the integer 3, because the meaning is unambiguous. Log the change, so a pattern of coercions can point to an unclear tool description.
4. Head 5 tokens, tail 5 tokens, and 30 omitted, since $40 - 10 = 30$.
5. A word that appears in few tool descriptions separates them better. The idf formula gives it a larger weight, because $\text{df}$ is small.

</details>
