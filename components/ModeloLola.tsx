/**
 * La modelo de LoleardLola: una ilustración de moda inspirada en una foto
 * de Juliana (diciembre de 2026): melena rubia ondulada a los hombros,
 * gafas redondas oscuras, sonrisa, poncho tejido beige de cuello alto y
 * mangas negras. Es un dibujo (SVG), no una foto: se ve nítida en
 * cualquier tamaño y no pesa.
 */
export default function ModeloLola({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label="Modelo de LoleardLola" className={className}>
      <defs>
        <clipPath id="modelo-circulo">
          <circle cx="100" cy="100" r="98" />
        </clipPath>
        <linearGradient id="modelo-fondo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff5f7" />
          <stop offset="1" stopColor="#fbd3dc" />
        </linearGradient>
        <linearGradient id="modelo-pelo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8c6a45" />
          <stop offset="0.35" stopColor="#c9a06a" />
          <stop offset="1" stopColor="#e9cd98" />
        </linearGradient>
        <linearGradient id="modelo-poncho" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cdb59e" />
          <stop offset="1" stopColor="#b89d84" />
        </linearGradient>
      </defs>
      <g clipPath="url(#modelo-circulo)">
        <circle cx="100" cy="100" r="98" fill="url(#modelo-fondo)" />
        {/* Pelo, detrás de la cara */}
        <path
          d="M60 96 C52 62 70 34 100 33 C131 32 150 60 142 96 C140 112 147 124 139 133 C127 129 120 120 118 108 L82 108 C80 120 73 129 61 133 C53 124 61 112 60 96 Z"
          fill="url(#modelo-pelo)"
        />
        {/* Cuello */}
        <path d="M89 104 L111 104 L112 124 L88 124 Z" fill="#e7b893" />
        {/* Poncho tejido de cuello alto */}
        <path d="M28 200 C30 162 52 138 82 128 L118 128 C148 138 170 162 172 200 Z" fill="url(#modelo-poncho)" />
        <path
          d="M80 116 C84 110 116 110 120 116 L123 134 C111 141 89 141 77 134 Z"
          fill="#bea38a"
        />
        <g stroke="#a98e75" strokeWidth="1" opacity="0.55" fill="none">
          <path d="M82 121 C94 125 106 125 118 121" />
          <path d="M80 127 C93 132 107 132 120 127" />
          <path d="M60 160 L62 200 M80 150 L81 200 M100 146 L100 200 M120 150 L119 200 M140 160 L138 200" />
        </g>
        {/* Las mangas negras, asomando debajo del poncho */}
        <path d="M24 200 L32 172 C38 176 46 178 52 178 L48 200 Z" fill="#1d1d1d" />
        <path d="M176 200 L168 172 C162 176 154 178 148 178 L152 200 Z" fill="#1d1d1d" />
        <path d="M30 174 C50 182 70 168 84 150 M170 174 C150 182 130 168 116 150" stroke="#a98e75" strokeWidth="1.2" fill="none" opacity="0.6" />
        {/* Cara */}
        <ellipse cx="100" cy="78" rx="25" ry="30" fill="#f0c6a4" />
        <circle cx="86" cy="90" r="5" fill="#ec88a0" opacity="0.25" />
        <circle cx="114" cy="90" r="5" fill="#ec88a0" opacity="0.25" />
        {/* Pelo de adelante: raya al lado y ondas */}
        <path d="M74 82 C69 53 86 40 103 41 C121 42 133 56 127 80 C123 67 113 57 98 55 C91 62 82 68 74 82 Z" fill="#d8b07a" />
        <path d="M74 78 C63 88 73 99 66 109 C60 117 68 123 61 129 C74 127 82 112 80 96 Z" fill="#d2a872" />
        <path d="M127 76 C138 86 128 99 135 109 C141 117 133 123 140 129 C127 127 119 112 121 96 Z" fill="#d2a872" />
        <g stroke="#f1dcae" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.9">
          <path d="M84 50 C92 46 102 46 110 50" />
          <path d="M71 90 C66 97 72 103 67 110 C64 115 68 119 65 123" />
          <path d="M130 88 C135 95 129 102 134 109 C137 114 133 118 136 122" />
          <path d="M77 62 C80 56 86 52 92 51" />
        </g>
        {/* Gafas redondas oscuras */}
        <g>
          <circle cx="89" cy="76" r="8.5" fill="#3a2b24" stroke="#7a5236" strokeWidth="1.4" />
          <circle cx="111" cy="76" r="8.5" fill="#3a2b24" stroke="#7a5236" strokeWidth="1.4" />
          <path d="M97.5 75 Q100 72.5 102.5 75" stroke="#7a5236" strokeWidth="1.4" fill="none" />
          <path d="M84 72 Q87 69.5 90 70" stroke="#ffffff" strokeWidth="1.2" fill="none" opacity="0.4" />
          <path d="M106 72 Q109 69.5 112 70" stroke="#ffffff" strokeWidth="1.2" fill="none" opacity="0.4" />
        </g>
        {/* Nariz y sonrisa */}
        <path d="M100 82 Q98 88 101.5 89.5" stroke="#d39a78" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M90 95 Q100 104 110 95 Q100 99.5 90 95 Z" fill="#ffffff" stroke="#c0606b" strokeWidth="1.3" strokeLinejoin="round" />
        {/* Arete plateado */}
        <circle cx="75.5" cy="93" r="1.8" fill="#c7cbd1" />
      </g>
    </svg>
  );
}
