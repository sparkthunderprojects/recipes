/** Every picture on the site lives in the Cloudflare R2 bucket "recipes-images" and is served from /images/. */
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Stored = { body: ReadableStream; httpMetadata?: { contentType?: string } };
export type Bucket = {
  get(key: string): Promise<Stored | null>;
  put(key: string, value: ArrayBuffer, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
  delete(key: string): Promise<void>;
};
type Env = { RECIPE_IMAGES: Bucket; ASSETS: { fetch(url: URL): Promise<Response> } };

export const imageEnv = () => getCloudflareContext().env as unknown as Env;
