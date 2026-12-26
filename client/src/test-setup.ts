// A request that is still on its way when a test ends goes nowhere, instead of
// looking for a real server.
globalThis.fetch = () => new Promise(() => {});
