# 🔧 Corregir Error: redirect_uri_mismatch

## ❌ El Error

```
Error 400: redirect_uri_mismatch
```

Esto significa que la URI de redirección configurada en Google Cloud Console **NO coincide exactamente** con la que NextAuth está usando.

## ✅ Solución Paso a Paso

### Paso 1: Ve a Google Cloud Console - Credenciales

**Abre este link:**
```
https://console.cloud.google.com/apis/credentials
```

### Paso 2: Encuentra tus Credenciales OAuth

En la página de "Credenciales", verás una lista. Busca:
- **Tipo**: "ID de cliente de OAuth 2.0"
- **Nombre**: Algo como "App Factory Pro" o "Web client"

**Haz clic en el nombre** para editarlo (o haz clic en el ícono de lápiz ✏️)

### Paso 3: Verifica las URIs de Redirección Autorizadas

En la sección **"URIs de redirección autorizados"**, debes tener **EXACTAMENTE** esta URI:

```
http://localhost:3000/api/auth/callback/google
```

### ⚠️ Verificaciones Importantes:

1. **Debe ser HTTP, no HTTPS** (para desarrollo local)
   - ✅ Correcto: `http://localhost:3000/api/auth/callback/google`
   - ❌ Incorrecto: `https://localhost:3000/api/auth/callback/google`

2. **No debe tener espacios** al inicio o al final
   - ✅ Correcto: `http://localhost:3000/api/auth/callback/google`
   - ❌ Incorrecto: ` http://localhost:3000/api/auth/callback/google `

3. **No debe tener barra diagonal al final**
   - ✅ Correcto: `http://localhost:3000/api/auth/callback/google`
   - ❌ Incorrecto: `http://localhost:3000/api/auth/callback/google/`

4. **Debe ser exactamente "localhost", no "127.0.0.1"**
   - ✅ Correcto: `http://localhost:3000/api/auth/callback/google`
   - ❌ Incorrecto: `http://127.0.0.1:3000/api/auth/callback/google`

5. **El puerto debe ser 3000** (el que usa tu app)
   - ✅ Correcto: `http://localhost:3000/api/auth/callback/google`
   - ❌ Incorrecto: `http://localhost:3001/api/auth/callback/google`

### Paso 4: Agregar o Corregir la URI

Si la URI no está o está incorrecta:

1. **Si ya existe una URI incorrecta**: Haz clic en la X para eliminarla
2. **Haz clic en "+ Agregar URI"**
3. **Copia y pega exactamente esto:**
   ```
   http://localhost:3000/api/auth/callback/google
   ```
4. **Haz clic en "GUARDAR"** (abajo)

### Paso 5: Espera unos segundos

Los cambios en Google Cloud Console pueden tardar **10-30 segundos** en aplicarse.

### Paso 6: Limpia las Cookies del Navegador

1. Abre las herramientas de desarrollador (F12)
2. Ve a la pestaña "Application" o "Aplicación"
3. En el menú lateral, busca "Cookies"
4. Haz clic en `http://localhost:3000`
5. Haz clic derecho → "Clear" o "Limpiar"

O simplemente abre una ventana de incógnito.

### Paso 7: Reinicia el Servidor

```bash
# Detén el servidor (Ctrl+C)
npm run dev
```

### Paso 8: Prueba de Nuevo

1. Abre `http://localhost:3000`
2. Haz clic en "Login with Google"
3. Debería funcionar ahora ✅

---

## 🔍 Verificar la URI Actual

Si quieres ver qué URI está intentando usar NextAuth, revisa el error completo en Google. Debería decir algo como:

```
The redirect URI in the request: http://localhost:3000/api/auth/callback/google
does not match the ones authorized for the OAuth client.
```

La URI que aparece en "The redirect URI in the request" es la que debes copiar **exactamente** en Google Cloud Console.

---

## 📸 Cómo Debería Verse

En Google Cloud Console, en la sección de "URIs de redirección autorizados", deberías ver:

```
URIs de redirección autorizados
1  http://localhost:3000/api/auth/callback/google  [X]
   + Agregar URI
```

---

## 🆘 Si Sigue Sin Funcionar

### Opción 1: Crear Nuevas Credenciales

A veces es más fácil crear credenciales nuevas desde cero:

1. Ve a: https://console.cloud.google.com/apis/credentials
2. Clic en "+ CREAR CREDENCIALES"
3. Selecciona "ID de cliente de OAuth"
4. Tipo: "Aplicación web"
5. Nombre: `App Factory Pro New`
6. URIs de redirección: `http://localhost:3000/api/auth/callback/google`
7. Clic en "CREAR"
8. Copia el nuevo Client ID y Client Secret
9. Actualiza tu archivo `.env` con las nuevas credenciales
10. Reinicia el servidor

### Opción 2: Verificar el .env

Asegúrate de que tu archivo `.env` tenga:

```env
NEXTAUTH_URL="http://localhost:3000"
GOOGLE_CLIENT_ID="tu-client-id-aqui"
GOOGLE_CLIENT_SECRET="tu-client-secret-aqui"
NEXTAUTH_SECRET="bKAQxw5lnovgDbdBp/ksKghJm4vV4LXW7SuvAKYHXL4="
```

**Importante**: `NEXTAUTH_URL` debe ser `http://localhost:3000` (sin barra al final)

### Opción 3: Verificar que el servidor esté en el puerto 3000

Cuando ejecutas `npm run dev`, verifica que diga:

```
- Local:        http://localhost:3000
```

Si dice otro puerto (como 3001), entonces necesitas:
- O cambiar la URI en Google Cloud Console al puerto correcto
- O forzar el puerto 3000: `PORT=3000 npm run dev`

---

## ✅ Checklist Final

- [ ] URI en Google Cloud Console es exactamente: `http://localhost:3000/api/auth/callback/google`
- [ ] No hay espacios ni caracteres extra
- [ ] Es HTTP, no HTTPS
- [ ] Es localhost, no 127.0.0.1
- [ ] El puerto es 3000
- [ ] Guardaste los cambios en Google Cloud Console
- [ ] Esperaste 30 segundos después de guardar
- [ ] Limpiaste las cookies del navegador
- [ ] Reiniciaste el servidor
- [ ] El archivo .env tiene las credenciales correctas
- [ ] NEXTAUTH_URL es `http://localhost:3000`

---

Sigue estos pasos cuidadosamente y el error debería desaparecer. ¡Avísame si necesitas ayuda con algún paso!
