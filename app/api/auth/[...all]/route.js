import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "../../../../lib/auth.mjs";

const unavailable = () => Response.json({ message: "Authentification indisponible." }, { status: 503 });
export const { GET, POST } = auth ? toNextJsHandler(auth) : { GET: unavailable, POST: unavailable };
