# ADR-004 — Sesiones JWT y refresh tokens

**Estado:** Aceptada · 2026-12-16

## Decisión
1. Access token JWT de vida corta (~15 min) con `sub`, `role` y `jti`.
2. Refresh token opaco y aleatorio, **guardado hasheado** en `refresh_tokens`.
3. Rotación en cada uso con detección de reutilización: un token ya rotado revoca toda su familia.
4. Contraseñas con `argon2id`.
5. Refresh token en cookie `HttpOnly; Secure; SameSite` para cliente web; en el cuerpo si es solo API/móvil.
6. Logout revoca la familia; el cambio de contraseña revoca todas las sesiones del usuario.
7. Rate limiting en login y refresh.

## Tabla `refresh_tokens`
`id` (uuid, PK) · `user_id` (FK) · `family_id` (uuid) · `token_hash` (único) · `expires_at` · `revoked_at` (nullable) · `replaced_by` (nullable) · `created_at` · `user_agent`, `ip` (opcionales).
