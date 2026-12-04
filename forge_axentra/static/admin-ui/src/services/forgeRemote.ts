import { invokeRemote } from '@forge/bridge';

export async function callAdminRemote<T>(
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown
): Promise<T> {
  const response = await invokeRemote({
    path,
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`Forge remote call failed (${response.status})`);
  }

  return response.body as T;
}
