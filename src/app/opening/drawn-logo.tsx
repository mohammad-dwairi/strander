import type { FC } from 'react'

import styles from './opening.module.css'

/** The logo while Strander opens, whose two strands draw themselves. An image cannot do that, so its shapes stand here again. */
export const DrawnLogo: FC<{ readonly size: number }> = ({ size }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 1024 1024" className={styles.drawn}>
    <defs>
      <linearGradient id="drawn-tile" gradientUnits="userSpaceOnUse" x1="512" y1="100" x2="512" y2="924">
        <stop stopColor="#414961" />
        <stop offset=".5" stopColor="#262b36" />
        <stop offset="1" stopColor="#15181e" />
      </linearGradient>
      <linearGradient id="drawn-fold" gradientUnits="userSpaceOnUse" x1="488" y1="416" x2="536" y2="608">
        <stop stopColor="#303396" />
        <stop offset=".5" stopColor="#838cff" />
        <stop offset="1" stopColor="#4143b6" />
      </linearGradient>
      <linearGradient id="drawn-top" gradientUnits="userSpaceOnUse" x1="650" y1="248" x2="338" y2="462">
        <stop stopColor="#f6f7ff" />
        <stop offset=".5" stopColor="#abb5ff" />
        <stop offset="1" stopColor="#6973df" />
      </linearGradient>
      <linearGradient id="drawn-bottom" gradientUnits="userSpaceOnUse" x1="650" y1="248" x2="338" y2="462">
        <stop stopColor="#8cebd1" />
        <stop offset=".5" stopColor="#58c9ba" />
        <stop offset="1" stopColor="#2a889a" />
      </linearGradient>
      <filter id="drawn-outer" colorInterpolationFilters="sRGB">
        <feDropShadow dx="0" dy="13.2" stdDeviation="12" floodColor="#10152f" floodOpacity=".28" />
      </filter>
      <filter id="drawn-middle" x="-25%" y="-30%" width="150%" height="160%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="0" dy="12" stdDeviation="11" floodOpacity=".28" />
      </filter>
      <filter id="drawn-edge" x="-25%" y="-30%" width="150%" height="160%" colorInterpolationFilters="sRGB">
        <feDropShadow dx="0" dy="8.8" stdDeviation="8" floodColor="#060b21" floodOpacity=".28" />
      </filter>

      <mask id="drawn-strands" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
        <path fill="#fff" d="M0 0H1024V1024H0Z" />
        <path d="M200 294.5H800V309.5H200ZM200 350.5H800V365.5H200Z" />
      </mask>
      <mask id="drawn-joining" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">
        <path fill="#fff" d="M0 385H1024V1024H0Z" />
        <path d="M245 389L642 540L642 540L251 375ZM228 436L625 588L625 588L234 423Z" />
      </mask>
    </defs>
    <path
      fill="url(#drawn-tile)"
      stroke="#abb5ff"
      strokeOpacity=".32"
      strokeWidth="5"
      filter="url(#drawn-outer)"
      d="M392 100H632C853 100 924 171 924 392V632C924 853 853 924 632 924H392C171 924 100 853 100 632V392C100 171 171 100 392 100Z"
    />
    <g className={styles.fold} filter="url(#drawn-middle)">
      <path
        fill="url(#drawn-fold)"
        mask="url(#drawn-joining)"
        d="M260 422Q293 350 333 355L744 520Q790 539 779 571L764 602Q731 674 691 669L280 504Q234 485 245 453Z"
      />
    </g>
    <g className={styles.strand} filter="url(#drawn-edge)">
      <path
        fill="url(#drawn-top)"
        mask="url(#drawn-strands)"
        d="M245 453L325 285Q342 246 386 246H752Q777 246 766 269L713 379Q697 414 655 414H315Q265 414 245 453Z"
      />
    </g>
    <g className={styles.strand} data-second filter="url(#drawn-edge)">
      <path
        transform="rotate(180 512 512)"
        fill="url(#drawn-bottom)"
        d="M245 453L325 285Q342 246 386 246H752Q777 246 766 269L713 379Q697 414 655 414H315Q265 414 245 453Z"
      />
    </g>
  </svg>
)
