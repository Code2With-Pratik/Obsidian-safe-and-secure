'use client';

import { splitIconClassName, useIconContainerHover } from './use-icon-container-hover';

import * as React from 'react';
import { motion, type Variants } from 'motion/react';

import {
  getVariants,
  useAnimateIconContext,
  IconWrapper,
  type IconProps,
} from '@animate-ui/react/icons';

type PencilProps = IconProps<keyof typeof animations>;

const animations = {
  default: {
    pencil: {
      initial: { x: 0, y: 0 },
      animate: {
        x: [0, -1, 0.5, -1, 0.5, 0],
        y: [0, 1, -0.5, 1, -0.5, 0],
        transition: { duration: 0.8, ease: 'easeInOut' },
      },
    },
    path1: {},
    path2: {},
  } satisfies Record<string, Variants>,
} as const;

function IconComponent({ size, ...props }: PencilProps) {
  const { controls } = useAnimateIconContext();
  const variants = getVariants(animations);

  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <motion.g variants={variants.pencil} initial="initial" animate={controls}>
        <motion.path
          d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
          variants={variants.path1}
          initial="initial"
          animate={controls}
        />
        <motion.path
          d="m15 5 4 4"
          variants={variants.path2}
          initial="initial"
          animate={controls}
        />
      </motion.g>
    </motion.svg>
  );
}

function Pencil(props: PencilProps) {
  const { ref, hovered } = useIconContainerHover<HTMLSpanElement>();
  const classNames = typeof props.className === 'string'
    ? splitIconClassName(props.className)
    : { containerClassName: "contents", iconClassName: props.className };

  return (
    <span ref={ref} className={classNames.containerClassName}>
      <IconWrapper
        icon={IconComponent}
        {...props}
        size={props.size ?? 24}
        className={classNames.iconClassName}
        animate={props.animate ?? (hovered ? props.animateOnHover ?? 'default' : false)}
      />
    </span>
  );
}

export {
  animations,
  Pencil,
  Pencil as PencilIcon,
  type PencilProps,
  type PencilProps as PencilIconProps,
};
