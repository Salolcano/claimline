import type { NextConfig } from "next";

/** No server, no route handlers: the console reads GenLayer from the browser
 *  and the person's wallet signs. Nothing here holds a key. */
const config: NextConfig = { reactStrictMode: true };
export default config;
