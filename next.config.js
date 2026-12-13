/** @type {import('next').NextConfig} */
// Cabeceras de seguridad para todas las páginas y la API.
// - X-Frame-Options / frame-ancestors: nadie puede meter LoleardLola dentro
//   de otra página (evita engañar a la clienta con un clic escondido).
// - nosniff: el navegador no adivina el tipo de los archivos.
// - Referrer-Policy: al salir a una tienda solo se envía el sitio, no la ruta.
// - HSTS: el navegador solo entra por https.
// - Permissions-Policy: la cámara queda para la propia página (subir fotos);
//   micrófono, ubicación y pagos quedan apagados.
const cabecerasDeSeguridad = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
];

const nextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: cabecerasDeSeguridad }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.pinimg.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "s.pinimg.com" },
    ],
  },
};

module.exports = nextConfig;
