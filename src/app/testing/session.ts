/** Test helper: stores a login the way AuthService does, with a token that expires in the given minutes. */
export function storeLogin(userId: number, managerAccess: number, expiresInMinutes = 60): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInMinutes * 60;
  const token = `header.${btoa(JSON.stringify({ exp }))}.signature`;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify({ userId, managerAccess }));
  return token;
}
