// أيقونات الشريط السفلي — SVG خفيفة بدل الإيموجي
import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

export interface NavIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const DEFAULT_SIZE = 22;
const DEFAULT_COLOR = '#1E1E1E';

function svgProps({ size = DEFAULT_SIZE, color = DEFAULT_COLOR, strokeWidth = 1.8 }: NavIconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
}

export function HomeIcon(props: NavIconProps) {
  return (
    <Svg {...svgProps(props)}>
      <Path d="M3 10.6 12 3.2l9 7.4" />
      <Path d="M5.6 9.9V20a1 1 0 0 0 1 1H10v-5.4h4V21h3.4a1 1 0 0 0 1-1V9.9" />
    </Svg>
  );
}

export function NotebookIcon(props: NavIconProps) {
  return (
    <Svg {...svgProps(props)}>
      <Path d="M6.5 2.8h12.7a1 1 0 0 1 1 1v16.4a1 1 0 0 1-1 1H6.5" />
      <Path d="M6.5 2.8A2.6 2.6 0 0 0 3.9 5.4v13.2a2.6 2.6 0 0 0 2.6 2.6" />
      <Path d="M9.8 7.6h6.4" />
      <Path d="M9.8 11.6h6.4" />
    </Svg>
  );
}

export function BellIcon(props: NavIconProps) {
  return (
    <Svg {...svgProps(props)}>
      <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <Path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </Svg>
  );
}

export function UserIcon(props: NavIconProps) {
  return (
    <Svg {...svgProps(props)}>
      <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <Circle cx="12" cy="7" r="4" />
    </Svg>
  );
}
