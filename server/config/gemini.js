// 1) Extract the JSON from a single raw SSE event
const parseEvent = (rawEvent) => {
    const lines = rawEvent.split('\n');
    // array of strings
        // const lines = [
        //     'event: step.delta',
        //     'data: {"text":"Hello"}',
        // ];

    // find the first array that match the condition
    const dataLine = lines.find((line) => line.startsWith('data:'));
    if (!dataLine) return null;

    const json = dataLine.slice(5).trim(); // remove the word "data:" from the string and remove spaces
    if (json === '[DONE]') return null;

    try {
        return JSON.parse(json);
    } catch {
        return null;
    }
};

// 2) Convert a Gemini event into simple items
// it returns an array because one event can produce more than one item (see interaction.completed)
// pendingCalls keeps the function calls that are still arriving in pieces: step index -> { id, name, args }
const toChunks = (event, pendingCalls) => {
    // if the event_type is delta (the stream still continue), return below:
    const isText = event.event_type === 'step.delta' && event.delta?.type === 'text';
    if (isText) {
        return [{ type: 'text', text: event.delta.text }];
    }

    // if the event is interaction.created or interaction.completed, grab the id so it can be saved to the DB as lastInteractionId
    // if the event just started / created or finished, take the id to save it to DB lastInteractionId
    const hasId = event.event_type === 'interaction.created' || event.event_type === 'interaction.completed';
    if (hasId) {
        const chunks = [{ type: 'id', id: event.interaction.id }];

        // completed also carries the status
        // "requires_action" = the model asked us to run functions, then send the results back
        if (event.event_type === 'interaction.completed') {
            chunks.push({ type: 'status', status: event.interaction.status });
        }

        return chunks;
    }

    // a function call starts: remember its id and name (the arguments are still empty here)
    if (event.event_type === 'step.start' && event.step?.type === 'function_call') {
        pendingCalls.set(event.index, { id: event.step.id, name: event.step.name, args: '' });
        return [];
    }

    // the arguments arrive in pieces (a partial JSON string), so accumulate them
    if (event.event_type === 'step.delta' && event.delta?.type === 'arguments_delta') {
        const call = pendingCalls.get(event.index);
        if (call) call.args += event.delta.arguments;
        return [];
    }

    // the step is finished: the arguments are complete, so parse them and give the call out
    if (event.event_type === 'step.stop') {
        const call = pendingCalls.get(event.index);
        if (!call) return []; // not a function call step

        pendingCalls.delete(event.index);
        return [{
            type: 'function_call',
            id: call.id,
            name: call.name,
            arguments: call.args ? JSON.parse(call.args) : {},
        }];
    }

    // an error inside the stream: stop here, the controller will report it
    if (event.event_type === 'error') {
        throw new Error(event.error?.message || 'Gemini stream error');
    }

    return []; // ignore another event
};

// 3) Main function: send the request, read the stream, and yield the chunks one by one
// tools = the function declarations, they only apply to this one request, so send them on every call
const stream = async function* (input, previousInteractionId, signal, tools, systemInstruction) {
    const body = { model: process.env.GEMINI_MODEL, input, stream: true };
    if (previousInteractionId) {
        body.previous_interaction_id = previousInteractionId;
    }
    if (tools?.length) {
        body.tools = tools;
    }
    if (systemInstruction) {
        body.system_instruction = systemInstruction;
    }

    const response = await fetch(process.env.GEMINI_ENDPOINT, {
        method: 'POST',
        headers: {
            'x-goog-api-key': process.env.GEMINI_API_KEY,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal,
    });

        if (!response.ok) {
            // before
            // throw new Error(`Gemini API error ${response.status}: ${await response.text()}`);
            // after
            // Gemini answers with JSON like {"error":{"message":"...","code":"..."}}, keep only the message
            const text = await response.text();
            let message = text;
            try {
                message = JSON.parse(text).error?.message || text;
            } catch {
                // not JSON, keep the raw text
            }

            throw new Error(message);
        }

    // const decoder = new TextDecoder();          // default: UTF-8
    // const text = decoder.decode(chunk);         // bytes -> string
    const decoder = new TextDecoder();
    let buffer = ''; // tempat menampung data yang belum lengkap
    const pendingCalls = new Map(); // function calls that haven't finished arriving

    // response.body          // ReadableStream<Uint8Array>  -> byte, dibaca sepotong-sepotong
    // await response.text()  // string  -> menunggu SEMUA byte masuk, lalu didekode
    // await response.json()  // object  -> menunggu SEMUA byte masuk, didekode, lalu di-parse
    for await (const bytes of response.body) {
        // bytes -> string
        buffer += decoder.decode(bytes, { stream: true });
        buffer = buffer.replace(/\r\n/g, '\n');
        // turn 'enter' (new line) into '\n'
            // \r\n = enter button (windows version)
            // replace with regular '\n'

        const rawEvents = buffer.split('\n\n');
        buffer = rawEvents.pop(); // event terakhir mungkin belum lengkap, simpan dulu

        // every event, we do:
        for (const rawEvent of rawEvents) {
            const event = parseEvent(rawEvent);
            if (!event) continue;

            for (const chunk of toChunks(event, pendingCalls)) {
                yield chunk;
            }
        }
    }
};

// delete a stored interaction on Gemini's side
// this relies on GEMINI_ENDPOINT being https://generativelanguage.googleapis.com/v1beta/interactions
export const deleteInteraction = async (id) => {
    const response = await fetch(`${process.env.GEMINI_ENDPOINT}/${id}`, {
        method: 'DELETE',
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY },
    });

    if (!response.ok) {
        throw new Error(`Gemini delete error ${response.status}`);
    }
};

export default stream;

// \n new line in event
// \n\n last event

// example data (short version):
// 'event: a\ndata: 1\n\nevent: b\ndata: 2\n\n'
// or
// 'event: step.delta\ndata: {"text":"He"}\n\nevent: step.delta\ndata: {"text":"lo"}\n\nevent: done\ndata: [DONE]\n\n'

// example event:
// event: step.delta
// data: {"index":1,"delta":{"text":"Halo","type":"text"},"event_type":"step.delta"}
// or
// event: interaction.created
// data: {"interaction":{"id":"v1_abc123","status":"in_progress",...},"event_type":"interaction.created"}

// example of a function call (the arguments can arrive in more than one step.delta):
// event: step.start
// data: {"index":3,"step":{"id":"ktr5aysg","type":"function_call","name":"search_applications","arguments":{}},"event_type":"step.start"}
// event: step.delta
// data: {"index":3,"delta":{"arguments":"{\"search\":\"Google\"}","type":"arguments_delta"},"event_type":"step.delta"}
// event: step.stop
// data: {"index":3,"event_type":"step.stop"}
// event: interaction.completed   <- status is "requires_action"

// ilustration:
// event: step.delta\n
// data: {"text":"He"}\n
// \n                          <- \n\n (event 1 done)
// event: step.delta\n
// data: {"text":"lo"}\n
// \n                          <- \n\n (event 2 done)
// event: interaction.completed\n
// data: {...}\n
// \n                          <- \n\n (event 3 done)
// event: done\n
// data: [DONE]\n
// \n                           <- \n\n (last event finish "DONE")