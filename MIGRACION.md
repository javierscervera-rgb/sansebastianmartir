# Cambio de DNS: de IONOS a GitHub Pages (manteniendo el correo en IONOS)

El dominio y el correo siguen en IONOS. Solo cambian los registros que apuntan a la **web**.

## Estado actual (comprobado el 1-12-2026)

| Nombre | Tipo | Valor actual | Qué hacer |
|---|---|---|---|
| `@` (sansebastianmartir.es) | A | 217.160.0.89 | **Cambiar** (ver abajo) |
| `@` | AAAA | 2001:8d8:100f:f000::26f | **Cambiar** |
| `www` | A | 217.160.0.89 | **Borrar y sustituir por CNAME** |
| `@` | MX | mx00.ionos.es / mx01.ionos.es | No tocar (correo) |
| `@` | TXT | v=spf1 include:_spf-eu.ionos.com ~all | No tocar (correo) |
| `_dmarc` | TXT/CNAME | dmarc.ionos.es | No tocar (correo) |
| `s1-ionos._domainkey` | CNAME | s1.dkim.ionos.com | No tocar (correo) |
| `autodiscover` | CNAME | adsredir.ionos.info | No tocar (correo) |
| `noticias` | A / redirección IONOS | → grupo de WhatsApp | No tocar |

## Pasos, en este orden

1. **Última importación** (opcional): en GitHub → *Actions → Importar web antigua (IONOS) → Run workflow*, para recoger cualquier cambio reciente de la web vieja. Después del cambio de DNS ya no se puede (el importador se detiene solo).
2. **Quitar el modo de vista previa**: en `site.json` poner `"base_path": ""` y guardar (se republica sola).
3. **Dominio en GitHub**: repositorio → *Settings → Pages → Custom domain* → `www.sansebastianmartir.es` → *Save*.
   - Recomendado antes: verificar el dominio en *GitHub → Settings (de tu cuenta) → Pages → Add a domain*; GitHub te dará un registro TXT `_github-pages-challenge-javierscervera-rgb` que se añade en IONOS.
4. **IONOS → Dominios y SSL → sansebastianmartir.es**:
   - En *Uso del dominio* / *Destino*, desvincúlalo de MyWebsite (elige "Personalizado" / "Ninguno"). Hasta que no lo hagas IONOS no deja editar los registros A/AAAA. **No toques nada de correo.**
   - *DNS* → registro **A** de `@`: borra 217.160.0.89 y crea cuatro:
     `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - Registro **AAAA** de `@`: borra el actual y crea cuatro:
     `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - `www`: borra el registro A y crea un **CNAME** `www` → `javierscervera-rgb.github.io`
5. **Esperar** la propagación (minutos a unas horas, máx. 24 h). Comprobar con `nslookup www.sansebastianmartir.es`.
6. **HTTPS**: en *Settings → Pages* marcar **Enforce HTTPS** cuando GitHub lo permita (genera el certificado solo).
7. **Comprobar** la web, los formularios (activar FormSubmit desde el correo de secretaria) y que el correo sigue llegando.
8. Cuando todo funcione unos días, ya puedes **dar de baja el plan de MyWebsite** en IONOS, conservando el dominio y el correo.

## Vuelta atrás

Si algo falla, basta con volver a poner en IONOS el destino del dominio a MyWebsite (o el A `@`/`www` a 217.160.0.89 y el AAAA anterior).
