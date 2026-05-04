# 🔐 Guía: Configurar Google OAuth para App Factory Pro

## Paso 1: Acceder a Google Cloud Console

1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Inicia sesión con tu cuenta de Google (utreraabel91@gmail.com)

## Paso 2: Crear un Proyecto (si no tienes uno)

1. En la parte superior, haz clic en el selector de proyectos
2. Haz clic en "Nuevo proyecto"
3. Nombre del proyecto: `App Factory Pro` (o el que prefieras)
4. Haz clic en "Crear"
5. Espera a que se cree el proyecto y selecciónalo

## Paso 3: Habilitar Google+ API

1. En el menú lateral, ve a **"APIs y servicios"** → **"Biblioteca"**
2. Busca "Google+ API" o "Google Identity"
3. Haz clic en "Google+ API"
4. Haz clic en **"Habilitar"**

## Paso 4: Configurar Pantalla de Consentimiento OAuth

1. En el menú lateral, ve a **"APIs y servicios"** → **"Pantalla de consentimiento de OAuth"**
2. Selecciona **"Externo"** (para poder usar cualquier cuenta de Google)
3. Haz clic en **"Crear"**

### Información de la aplicación:
- **Nombre de la aplicación**: `App Factory Pro`
- **Correo electrónico de asistencia**: `utreraabel91@gmail.com`
- **Logotipo de la aplicación**: (opcional, puedes dejarlo en blanco)
- **Dominio de la aplicación**: (deja en blanco por ahora)
- **Dominios autorizados**: (deja en blanco por ahora)
- **Correo electrónico del desarrollador**: `utreraabel91@gmail.com`

4. Haz clic en **"Guardar y continuar"**

### Ámbitos (Scopes):
5. En la sección de ámbitos, haz clic en **"Agregar o quitar ámbitos"**
6. Selecciona estos ámbitos:
   - `userinfo.email`
   - `userinfo.profile`
   - `openid`
7. Haz clic en **"Actualizar"**
8. Haz clic en **"Guardar y continuar"**

### Usuarios de prueba:
9. Haz clic en **"Agregar usuarios"**
10. Agrega tu correo: `utreraabel91@gmail.com`
11. Haz clic en **"Agregar"**
12. Haz clic en **"Guardar y continuar"**

13. Revisa el resumen y haz clic en **"Volver al panel"**

## Paso 5: Crear Credenciales OAuth

1. En el menú lateral, ve a **"APIs y servicios"** → **"Credenciales"**
2. Haz clic en **"+ Crear credenciales"** (arriba)
3. Selecciona **"ID de cliente de OAuth"**

### Configuración del cliente OAuth:
- **Tipo de aplicación**: Selecciona **"Aplicación web"**
- **Nombre**: `App Factory Pro Web Client`

### URIs de redirección autorizados:
4. En la sección **"URIs de redirección autorizados"**, haz clic en **"+ Agregar URI"**
5. Agrega esta URL exacta:
   ```
   http://localhost:3000/api/auth/callback/google
   ```
6. Haz clic en **"Crear"**

## Paso 6: Copiar las Credenciales

Después de crear el cliente OAuth, verás un modal con:
- **Tu ID de cliente** (empieza con algo como `123456789-abc...apps.googleusercontent.com`)
- **Tu secreto de cliente** (una cadena aleatoria)

**¡IMPORTANTE!** Copia estas credenciales ahora, las necesitarás en el siguiente paso.

## Paso 7: Actualizar el archivo .env

Abre el archivo `.env` en tu proyecto y actualiza estas líneas:

```env
# Google OAuth
GOOGLE_CLIENT_ID="TU_CLIENT_ID_AQUI"
GOOGLE_CLIENT_SECRET="TU_CLIENT_SECRET_AQUI"
```

Reemplaza:
- `TU_CLIENT_ID_AQUI` con el ID de cliente que copiaste
- `TU_CLIENT_SECRET_AQUI` con el secreto de cliente que copiaste

### También actualiza el NEXTAUTH_SECRET:

Genera una clave secreta aleatoria. En PowerShell ejecuta:

```powershell
[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))
```

Copia el resultado y actualiza:

```env
NEXTAUTH_SECRET="LA_CLAVE_GENERADA_AQUI"
```

## Paso 8: Reiniciar el Servidor

1. Detén el servidor de desarrollo (Ctrl+C en la terminal)
2. Vuelve a ejecutar:
   ```bash
   npm run dev
   ```

## Paso 9: Probar el Login

1. Abre tu navegador en `http://localhost:3000`
2. Haz clic en "Login with Google"
3. Deberías ver la pantalla de consentimiento de Google
4. Selecciona tu cuenta `utreraabel91@gmail.com`
5. Acepta los permisos
6. Serás redirigido al dashboard

## 🔍 Verificar las Credenciales

Si copiaste las credenciales correctamente, tu archivo `.env` debería verse así:

```env
# Google OAuth
GOOGLE_CLIENT_ID="123456789-abcdefghijklmnop.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-AbCdEfGhIjKlMnOpQrStUvWxYz"
NEXTAUTH_SECRET="dGhpc2lzYXJhbmRvbXNlY3JldGtleWZvcm5leHRhdXRo"
```

## ⚠️ Solución de Problemas

### Error: "OAuth client was not found"
- Verifica que copiaste correctamente el `GOOGLE_CLIENT_ID`
- Asegúrate de que no haya espacios al inicio o final
- Verifica que el proyecto esté seleccionado en Google Cloud Console

### Error: "Redirect URI mismatch"
- Verifica que agregaste exactamente: `http://localhost:3000/api/auth/callback/google`
- No debe tener espacios ni caracteres extra
- Debe ser HTTP (no HTTPS) para desarrollo local

### Error: "Access blocked: This app's request is invalid"
- Asegúrate de haber agregado tu correo en "Usuarios de prueba"
- Verifica que la pantalla de consentimiento esté configurada

### El login funciona pero no guarda la sesión
- Verifica que `NEXTAUTH_SECRET` esté configurado
- Debe ser una cadena aleatoria de al menos 32 caracteres

## 📝 Notas Importantes

1. **Usuarios de prueba**: Mientras tu app esté en modo "Testing", solo los usuarios que agregues en "Usuarios de prueba" podrán iniciar sesión.

2. **Publicar la app**: Para permitir que cualquier usuario de Google inicie sesión, necesitas publicar la app (cambiar de "Testing" a "En producción") en la pantalla de consentimiento.

3. **Seguridad**: Nunca compartas tu `GOOGLE_CLIENT_SECRET` ni lo subas a repositorios públicos.

4. **Producción**: Cuando despliegues a producción, necesitarás:
   - Agregar la URL de producción en "URIs de redirección autorizados"
   - Actualizar `NEXTAUTH_URL` en el `.env` de producción

## ✅ Checklist

- [ ] Proyecto creado en Google Cloud Console
- [ ] Google+ API habilitada
- [ ] Pantalla de consentimiento configurada
- [ ] Usuario de prueba agregado (utreraabel91@gmail.com)
- [ ] Credenciales OAuth creadas
- [ ] URI de redirección agregado (http://localhost:3000/api/auth/callback/google)
- [ ] GOOGLE_CLIENT_ID copiado al .env
- [ ] GOOGLE_CLIENT_SECRET copiado al .env
- [ ] NEXTAUTH_SECRET generado y agregado al .env
- [ ] Servidor reiniciado
- [ ] Login probado exitosamente

---

Si sigues teniendo problemas después de seguir estos pasos, avísame y te ayudaré a resolverlos.
