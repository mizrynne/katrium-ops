import { useId } from 'react';

interface IconProps {
  className?: string;
}

/** 3D tactile leather guestbook / registry for Registered Guests */
export function TactileGuestBookIcon({ className = 'size-10' }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-cover`} x1="8" y1="6" x2="32" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B87D52" />
          <stop offset="100%" stopColor="#7C4D2B" />
        </linearGradient>
        <linearGradient id={`${uid}-spine`} x1="7" y1="8" x2="12" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8F5B36" />
          <stop offset="100%" stopColor="#5D371D" />
        </linearGradient>
        <linearGradient id={`${uid}-pages`} x1="11" y1="27" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FAF5EE" />
          <stop offset="100%" stopColor="#E4D7C5" />
        </linearGradient>
      </defs>
      <ellipse cx="20.5" cy="34.5" rx="12.5" ry="2.6" fill="black" fillOpacity="0.14" />
      {/* Bottom pages block */}
      <path
        d="M10 27.5L29 24.5C30.4 24.3 31.5 25.3 31.5 26.7V30.2C31.5 31.2 30.8 32 29.8 32.2L12.5 34.8C10.5 35.1 9 33.7 9 31.8V28.5C9 28 9.4 27.6 10 27.5Z"
        fill={`url(#${uid}-pages)`}
        stroke="#CBB9A1"
        strokeWidth="0.7"
      />
      {/* Spine */}
      <path
        d="M8.5 10.5C8.5 9.1 9.6 8 11 8L13 7.7V32.4L10.8 32.8C9.5 33 8.5 32 8.5 30.7V10.5Z"
        fill={`url(#${uid}-spine)`}
      />
      {/* Front cover */}
      <path
        d="M11.5 7.9L28.8 5.2C30.3 5 31.6 6.1 31.6 7.6V25.8C31.6 26.8 30.9 27.7 29.9 27.8L12.7 30.5C11.7 30.7 11 29.9 11 28.9V8.5C11 8.2 11.2 8 11.5 7.9Z"
        fill={`url(#${uid}-cover)`}
      />
      {/* Cover bevel highlight */}
      <path
        d="M12.2 8.5L28.6 6C29.6 5.8 30.5 6.6 30.5 7.6"
        stroke="#DFAC82"
        strokeOpacity="0.65"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Cream emblem plate */}
      <rect
        x="15.5"
        y="12.5"
        width="11"
        height="7.5"
        rx="1.8"
        transform="rotate(-8.5 15.5 12.5)"
        fill="#F8F1E7"
        fillOpacity="0.92"
      />
      {/* Bookmark ribbon */}
      <path d="M24 28.8L27.5 28.2V34.2L25.75 32.8L24 34.7V28.8Z" fill="#5D8768" />
    </svg>
  );
}

/** 3D tactile layered keycards for Returning Guests */
export function TactileKeycardIcon({ className = 'size-10' }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-back`} x1="6" y1="8" x2="29" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D7C7B2" />
          <stop offset="100%" stopColor="#A9947A" />
        </linearGradient>
        <linearGradient id={`${uid}-front`} x1="10" y1="13" x2="34" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#72A07E" />
          <stop offset="100%" stopColor="#466F52" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34.2" rx="13" ry="2.5" fill="black" fillOpacity="0.14" />
      {/* Back keycard */}
      <rect
        x="6.5"
        y="10.5"
        width="22"
        height="14.5"
        rx="3"
        transform="rotate(-10 6.5 10.5)"
        fill={`url(#${uid}-back)`}
      />
      {/* Front keycard */}
      <rect
        x="11"
        y="15"
        width="23"
        height="15"
        rx="3.2"
        transform="rotate(4 11 15)"
        fill={`url(#${uid}-front)`}
      />
      {/* Top specular edge */}
      <path
        d="M13.5 15.8L31.5 17"
        stroke="#A9D2B3"
        strokeOpacity="0.65"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Gold chip */}
      <rect
        x="14.5"
        y="20.5"
        width="5"
        height="3.8"
        rx="1"
        transform="rotate(4 14.5 20.5)"
        fill="#E9C77B"
      />
      {/* Key lines */}
      <path d="M22.5 21.5L29.5 22" stroke="#D7EDE0" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M22.3 24.3L27.2 24.6" stroke="#B6DBC3" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/** 3D tactile sculpted gold & sage crown for VIP Guests */
export function TactileCrownIcon({ className = 'size-10' }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-gold`} x1="8" y1="10" x2="32" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F2CE7A" />
          <stop offset="55%" stopColor="#D7A144" />
          <stop offset="100%" stopColor="#A67222" />
        </linearGradient>
        <linearGradient id={`${uid}-band`} x1="9" y1="26" x2="31" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C48932" />
          <stop offset="100%" stopColor="#895916" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34.2" rx="12" ry="2.4" fill="black" fillOpacity="0.14" />
      {/* Crown body */}
      <path
        d="M7.5 14.5L14.2 21.2L20 11.8L25.8 21.2L32.5 14.5L29.8 27.8H10.2L7.5 14.5Z"
        fill={`url(#${uid}-gold)`}
      />
      {/* Highlight facet */}
      <path
        d="M20 11.8L25.8 21.2L20 27.8H10.2L14.2 21.2L20 11.8Z"
        fill="#FCE29C"
        fillOpacity="0.28"
      />
      {/* Base velvet/gold band */}
      <rect x="9.5" y="26.5" width="21" height="4.4" rx="2" fill={`url(#${uid}-band)`} />
      {/* Center sage gem */}
      <circle cx="20" cy="23" r="2.2" fill="#5E9A71" stroke="#F8E7B9" strokeWidth="0.9" />
      {/* Tip pearls */}
      <circle cx="7.5" cy="14" r="1.9" fill="#F8E09B" />
      <circle cx="20" cy="11.2" r="2.2" fill="#FBE8B2" />
      <circle cx="32.5" cy="14" r="1.9" fill="#E9C26D" />
    </svg>
  );
}

/** 3D tactile warning shield for Blacklisted Guests */
export function TactileShieldAlertIcon({
  className = 'size-10',
  active = true,
}: IconProps & { active?: boolean }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-shield`} x1="9" y1="6" x2="31" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#DF7566' : '#B5ADA3'} />
          <stop offset="100%" stopColor={active ? '#A63D32' : '#7E756B'} />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="35" rx="10.5" ry="2.2" fill="black" fillOpacity="0.14" />
      {/* Extruded 3D side */}
      <path
        d="M20.5 6.8L31.5 10.6V19.6C31.5 26.8 26.8 31.8 20.5 34.5C14.2 31.8 9.5 26.8 9.5 19.6V10.6L20.5 6.8Z"
        fill={active ? '#7F2B23' : '#635B52'}
      />
      {/* Front shield face */}
      <path
        d="M19.5 6L30.5 9.8V18.8C30.5 26 25.8 31 19.5 33.7C13.2 31 8.5 26 8.5 18.8V9.8L19.5 6Z"
        fill={`url(#${uid}-shield)`}
      />
      {/* Specular left half */}
      <path
        d="M19.5 7.4L10 10.7V18.6C10 24.6 13.7 29.1 19.5 31.8V7.4Z"
        fill="white"
        fillOpacity="0.13"
      />
      {/* Exclamation */}
      <rect x="18.2" y="13.2" width="2.6" height="8.5" rx="1.3" fill="#FFF8F4" />
      <circle cx="19.5" cy="24.8" r="1.5" fill="#FFF8F4" />
    </svg>
  );
}

/** 3D isometric warm villa/building for Properties */
export function TactilePropertyBuildingIcon({ className = 'size-10' }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-front`} x1="8" y1="14" x2="22" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5ECE0" />
          <stop offset="100%" stopColor="#DFCEB9" />
        </linearGradient>
        <linearGradient id={`${uid}-side`} x1="22" y1="14" x2="33" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#CEB89D" />
          <stop offset="100%" stopColor="#AE9476" />
        </linearGradient>
        <linearGradient id={`${uid}-roof`} x1="8" y1="6" x2="32" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C47D4E" />
          <stop offset="100%" stopColor="#8F4E27" />
        </linearGradient>
      </defs>
      <ellipse cx="20.5" cy="34.5" rx="13" ry="2.5" fill="black" fillOpacity="0.14" />
      {/* Front wall */}
      <path d="M8.5 16L22 19.5V33.5L8.5 29.5V16Z" fill={`url(#${uid}-front)`} />
      {/* Side wall */}
      <path d="M22 19.5L32.5 15.5V29L22 33.5V19.5Z" fill={`url(#${uid}-side)`} />
      {/* Pitched roof */}
      <path d="M7 16L20 7.5L34 15L22 20L7 16Z" fill={`url(#${uid}-roof)`} />
      {/* Roof highlight ridge */}
      <path d="M8.5 15.8L20 8.5L32 14.8" stroke="#E4A77D" strokeOpacity="0.7" strokeWidth="1" strokeLinecap="round" />
      {/* Door */}
      <path d="M13.5 25L17 26V31.8L13.5 30.8V25Z" fill="#7D4A2A" />
      {/* Windows */}
      <path d="M10.5 19.5L13 20.2V23.2L10.5 22.5V19.5Z" fill="#7CA88A" />
      <path d="M16.5 21L19 21.7V24.7L16.5 24V21Z" fill="#7CA88A" />
      <path d="M24.8 21.2L27.2 20.3V23.4L24.8 24.3V21.2Z" fill="#638A70" />
      <path d="M28.8 19.7L30.8 18.9V22L28.8 22.8V19.7Z" fill="#638A70" />
    </svg>
  );
}

/** 3D isometric warm cognac sofa with cushion (directly echoes the reference aesthetic) for Active Units */
export function TactileSofaUnitIcon({ className = 'size-10' }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-back`} x1="8" y1="10" x2="31" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D38B57" />
          <stop offset="100%" stopColor="#9C572C" />
        </linearGradient>
        <linearGradient id={`${uid}-seat`} x1="9" y1="18" x2="32" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E19E6B" />
          <stop offset="100%" stopColor="#B46B39" />
        </linearGradient>
        <linearGradient id={`${uid}-base`} x1="7" y1="23" x2="33" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A65E32" />
          <stop offset="100%" stopColor="#723B1B" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34.2" rx="13.5" ry="2.5" fill="black" fillOpacity="0.15" />
      {/* Wooden legs */}
      <rect x="8.5" y="29" width="2.2" height="3.8" rx="0.8" fill="#5D3217" />
      <rect x="19" y="31.2" width="2.2" height="3.6" rx="0.8" fill="#5D3217" />
      <rect x="29.5" y="26.8" width="2.2" height="3.8" rx="0.8" fill="#4A2711" />
      {/* Sofa backrest */}
      <path
        d="M11 14.5C11 13.1 12.1 11.9 13.5 11.6L26.5 9.2C28.3 8.9 30 10.2 30 12V20.5L11 24.5V14.5Z"
        fill={`url(#${uid}-back)`}
      />
      {/* Seat cushions */}
      <path d="M10.5 22.8L22 25.5L31.5 21.5L20 18.8L10.5 22.8Z" fill={`url(#${uid}-seat)`} />
      {/* Front skirt / base */}
      <path d="M8.5 22.5L21 26L32.5 21.2V26.4L21 31.5L8.5 27.8V22.5Z" fill={`url(#${uid}-base)`} />
      {/* Left & right rolled armrests */}
      <path
        d="M7.5 19.5C7.5 18 8.9 17 10.3 17.5L13 18.5V26.2L8.5 24.8C7.9 24.6 7.5 24 7.5 23.4V19.5Z"
        fill="#BA7140"
      />
      <path
        d="M27.8 14.5C27.8 13.4 28.8 12.5 30 12.7L32 13C33 13.2 33.7 14 33.7 15V22.2L27.8 24.8V14.5Z"
        fill="#925027"
      />
      {/* Cream accent pillow */}
      <rect
        x="21.5"
        y="14.2"
        width="5.6"
        height="5.2"
        rx="1.2"
        transform="rotate(11 21.5 14.2)"
        fill="#FAF2E6"
        stroke="#DFCBB3"
        strokeWidth="0.6"
      />
    </svg>
  );
}

/** 3D tactile interlocking sync rings for Beds24 Linked */
export function TactileChannelLinkIcon({ className = 'size-10' }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-ringA`} x1="6" y1="12" x2="25" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#85B993" />
          <stop offset="100%" stopColor="#467354" />
        </linearGradient>
        <linearGradient id={`${uid}-ringB`} x1="15" y1="8" x2="34" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#DFAD7D" />
          <stop offset="100%" stopColor="#9E6234" />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34.2" rx="12.5" ry="2.4" fill="black" fillOpacity="0.14" />
      {/* Right/back warm bronze ring */}
      <g transform="rotate(-35 24 17)">
        <rect x="16" y="12.2" width="16" height="9.6" rx="4.8" stroke="#6E411E" strokeWidth="3.8" />
        <rect x="15.5" y="11.5" width="16" height="9.6" rx="4.8" stroke={`url(#${uid}-ringB)`} strokeWidth="3.6" />
      </g>
      {/* Left/front sage ring */}
      <g transform="rotate(-35 15.5 23.5)">
        <rect x="7.5" y="19.2" width="16" height="9.6" rx="4.8" stroke="#30543B" strokeWidth="3.8" />
        <rect x="7" y="18.5" width="16" height="9.6" rx="4.8" stroke={`url(#${uid}-ringA)`} strokeWidth="3.6" />
      </g>
      {/* Subtle specular glints */}
      <circle cx="11.5" cy="21" r="1" fill="#DDF3E4" fillOpacity="0.8" />
      <circle cx="27.5" cy="12.8" r="1" fill="#FCE5CF" fillOpacity="0.8" />
    </svg>
  );
}

/** 3D tactile amber badge / warning prism for Unlinked Units */
export function TactileUnlinkedAlertIcon({
  className = 'size-10',
  active = true,
}: IconProps & { active?: boolean }) {
  const uid = useId();
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-tri`} x1="9" y1="8" x2="31" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={active ? '#F0C46B' : '#BDB4A8'} />
          <stop offset="100%" stopColor={active ? '#C6882B' : '#857C71'} />
        </linearGradient>
      </defs>
      <ellipse cx="20" cy="34.5" rx="12" ry="2.4" fill="black" fillOpacity="0.14" />
      {/* Extruded 3D depth edge */}
      <path
        d="M19.2 7.8C20.2 6.1 22.6 6.1 23.6 7.8L33.4 27.6C34.3 29.4 33 31.5 31 31.5H11.8C9.8 31.5 8.5 29.4 9.4 27.6L19.2 7.8Z"
        fill={active ? '#8E5C15' : '#665E55'}
      />
      {/* Front triangle face */}
      <path
        d="M18.2 7C19.2 5.3 21.6 5.3 22.6 7L32.4 26.8C33.3 28.6 32 30.7 30 30.7H10.8C8.8 30.7 7.5 28.6 8.4 26.8L18.2 7Z"
        fill={`url(#${uid}-tri)`}
      />
      {/* Top highlight */}
      <path
        d="M10.4 26.8L19.2 9C19.7 8 21.1 8 21.6 9"
        stroke="#FCE8B5"
        strokeOpacity="0.6"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      {/* Exclamation mark */}
      <rect x="19.1" y="14.5" width="2.6" height="7.5" rx="1.3" fill="#FFF9EE" />
      <circle cx="20.4" cy="25.2" r="1.45" fill="#FFF9EE" />
    </svg>
  );
}
