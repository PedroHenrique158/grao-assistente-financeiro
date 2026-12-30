import type { ReactNode } from "react";

/**
 * Cenas em vetor, sem custo e sem licença de terceiros. Para trocar por uma ilustração,
 * preencha `images` da situação em Landing.tsx com um arquivo por formato de tela.
 */
export type SceneImages = { phone: string; tablet: string; desktop: string; alt: string };

const frame = (children: ReactNode) => (
  <svg viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice" aria-hidden>
    {children}
  </svg>
);

export const TireScene = () =>
  frame(
    <>
      <path fill="#1c0d09" d="M0 0h600v600H0z" />
      <path fill="#7c2d14" d="M0 0h390L250 520H0z" />
      <path fill="#d9641f" d="M60 0h210L120 520H0V210z" />
      <path fill="#f39a3a" d="M150 0h70L70 520H20z" />
      <path fill="#2b120b" d="M420 40h120v170H420z" />
      <path fill="#ffd35c" d="M436 56h40v64h-40zM484 56h40v64h-40z" />
      <path fill="#a8481c" d="M436 130h40v64h-40zM484 130h40v64h-40z" />
      <path fill="#0c0706" d="M0 512h600v88H0z" />
      <path fill="#3a160c" d="M0 512h330l-60 88H0z" />
      {/* moto */}
      <path fill="#093a3d" d="M196 262h250c34 0 62 20 74 52l14 40H330l-46-40h-88z" />
      <path fill="#12696b" d="M196 262h250c34 0 62 20 74 52H270z" />
      <path fill="#120a08" d="M176 238h210c16 0 26 10 26 24H164c0-14 4-24 12-24z" />
      <path fill="#b88a1e" d="M150 84h188v154H150z" />
      <path fill="#ffd35c" d="M150 84h124v154H150z" />
      <path fill="#ffe9ae" d="M150 84h188v14H150z" />
      <path fill="none" stroke="#b88a1e" strokeWidth="6" d="M150 150h188" />
      <path fill="#e8722a" d="M150 262h34v26h-34z" />
      {/* roda murcha, apoiada no aro */}
      <path
        fill="#0a0605"
        d="M250 262c74 0 132 56 132 128 0 46-14 84-34 108 22 6 28 22 12 26H140c-16-4-10-20 12-26-20-24-34-62-34-108 0-72 58-128 132-128z"
      />
      <path fill="none" stroke="#e8722a" strokeWidth="7" d="M132 350c14-48 58-78 108-80" />
      <circle cx="250" cy="398" r="86" fill="#1c0d09" stroke="#c9c2b2" strokeWidth="9" />
      <path
        stroke="#8f887a"
        strokeWidth="5"
        d="M250 316v164M168 398h164M192 340l116 116M308 340L192 456"
      />
      <circle cx="250" cy="398" r="22" fill="#ffd35c" />
      <path
        fill="none"
        stroke="#c9c2b2"
        strokeWidth="13"
        strokeLinecap="round"
        d="M250 398l150-54"
      />
      {/* chave de roda no chão */}
      <path
        fill="none"
        stroke="#ffd35c"
        strokeWidth="11"
        strokeLinecap="round"
        d="M424 556h118M482 536v40"
      />
    </>,
  );

export const DeskScene = () =>
  frame(
    <>
      <path fill="#07191c" d="M0 0h600v600H0z" />
      <path fill="#0d3a40" d="M330 50h220v250H330z" />
      <path fill="#0f5c5c" d="M330 50h220v110H330z" />
      <circle cx="492" cy="108" r="26" fill="#ffe9ae" />
      <path fill="#06272b" d="M330 210h44v-40h46v62h40v-84h50v52h40v100H330z" />
      <path
        fill="#ffd35c"
        d="M384 184h10v12h-10zM404 206h10v12h-10zM472 164h10v12h-10zM490 188h10v12h-10z"
      />
      <path stroke="#04100f" strokeWidth="10" fill="none" d="M330 50h220v250H330zM440 50v250" />
      {/* luz da luminária */}
      <path fill="#8a6418" d="M146 176L20 470h350L222 176z" opacity=".75" />
      <path fill="#d99c2b" d="M160 176L92 470h206l-90-294z" opacity=".7" />
      <path
        fill="none"
        stroke="#120d08"
        strokeWidth="11"
        strokeLinejoin="round"
        d="M64 470V250l70-120"
      />
      <path fill="#e8722a" d="M146 92l100 48-34 44H120z" />
      <path fill="#ffe9ae" d="M120 184h92l-10 12h-72z" />
      <path fill="#3b1a0d" d="M0 466h600v134H0z" />
      <path fill="#8f3f18" d="M20 466h350l70 134H0V500z" />
      {/* notebook */}
      <path fill="#0a1214" d="M206 300h230l18 166H188z" />
      <path fill="#1d8583" d="M220 314h202l14 138H206z" />
      <path fill="#ffd35c" d="M240 336h84l3 24h-89z" />
      <path fill="#bfe5dc" d="M236 378h150l1 9H235zM234 400h120v9H233zM232 422h140v9H231z" />
      <path fill="#c9c2b2" d="M160 466h322l26 22H134z" />
      {/* celular com o aviso */}
      <path fill="#0a1214" d="M452 512h108l14 52H446z" />
      <path fill="#ffd35c" d="M466 520h82l5 18h-92z" />
      {/* caneca e planta */}
      <path fill="#e8722a" d="M64 484h70v60c0 12-8 18-18 18H82c-10 0-18-6-18-18z" />
      <path fill="#f39a3a" d="M64 484h26v78h-8c-10 0-18-6-18-18z" />
      <path fill="none" stroke="#e8722a" strokeWidth="10" d="M134 500c32-4 32 42 0 38" />
      <path
        fill="#0f5c5c"
        d="M536 420c-50-26-54-80-34-118 32 26 44 64 34 118zM540 420c-6-64 20-100 58-112 8 50-14 92-58 112z"
      />
      <path fill="#1d8583" d="M538 420c-18-58-10-104 14-140 22 46 18 98-14 140z" />
      <path fill="#8f3f18" d="M500 418h84l-10 62h-64z" />
    </>,
  );

export const SalonScene = () =>
  frame(
    <>
      <path fill="#3a140d" d="M0 0h600v600H0z" />
      <path fill="#8f3416" d="M0 60L420 0h180v90L0 300z" />
      <path fill="#d9641f" d="M0 130L600 20v150L0 330z" />
      <path fill="#f39a3a" d="M0 180l600-120v44L0 236zM0 268l600-128v30L0 330z" />
      <path fill="#1b0906" d="M0 486h600v114H0z" />
      <path fill="#5c2110" d="M0 486h440l-120 114H0z" />
      {/* relógio */}
      <circle cx="448" cy="140" r="76" fill="#1b0906" />
      <circle cx="444" cy="136" r="68" fill="#fff3d6" />
      <path
        stroke="#1b0906"
        strokeWidth="6"
        strokeLinecap="round"
        d="M444 80v10M444 182v10M388 136h10M490 136h10"
      />
      <path fill="none" stroke="#1b0906" strokeWidth="9" strokeLinecap="round" d="M444 136V96" />
      <path fill="none" stroke="#c23a1a" strokeWidth="7" strokeLinecap="round" d="M444 136l32 20" />
      {/* cadeira vazia */}
      <path fill="#07292c" d="M186 520h130l18 26H168z" />
      <path fill="#c9c2b2" d="M240 440h22v84h-22z" />
      <path fill="#0b4447" d="M150 190c0-28 20-44 48-44h92c30 0 48 18 48 46v190H150z" />
      <path fill="#1d8583" d="M150 190c0-28 20-44 48-44h48c-26 6-38 22-38 48v188h-58z" />
      <path fill="none" stroke="#07292c" strokeWidth="6" d="M244 176v176" />
      <path
        fill="#12696b"
        d="M120 372h250c18 0 28 12 28 30s-12 40-34 40H126c-22 0-34-20-34-40s10-30 28-30z"
      />
      <path fill="#2ba3a0" d="M120 372h250c14 0 22 6 26 16H94c4-10 12-16 26-16z" />
      <path fill="#07292c" d="M84 300h40v80H84zM366 300h40v80h-40z" />
      <path
        fill="#1d8583"
        d="M72 284h62c8 0 12 6 12 14s-4 14-12 14H72zM354 284h62c8 0 12 6 12 14s-4 14-12 14h-62z"
      />
      {/* mesinha com esmaltes */}
      <path fill="#1b0906" d="M446 400h140v14H446zM462 414h12v128h-12zM558 414h12v128h-12z" />
      <path fill="#ffd35c" d="M460 362h28v38h-28z" />
      <path fill="#e8722a" d="M500 362h28v38h-28z" />
      <path fill="#c23a1a" d="M540 362h28v38h-28z" />
      <path fill="#120a08" d="M467 330h14v32h-14zM507 330h14v32h-14zM547 330h14v32h-14z" />
    </>,
  );
