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

type CompassProps = IconProps<keyof typeof animations>;

const animations = {
  default: {
    path: {
      initial: {
        rotate: 0,
      },
      animate: {
        rotate: [0, 95, 75],
        transition: {
          duration: 0.7,
          ease: 'easeInOut',
        },
      },
    },
    circle: {},
  } satisfies Record<string, Variants>,
  'default-loop': {
    path: {
      initial: {
        rotate: 0,
      },
      animate: {
        rotate: [0, 95, 75, -20, 0],
        transition: {
          duration: 1.4,
          ease: 'easeInOut',
        },
      },
    },
    circle: {},
  } satisfies Record<string, Variants>,
} as const;

function IconComponent({ size, ...props }: CompassProps) {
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
      <motion.path
        d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"
        variants={variants.path}
        initial="initial"
        animate={controls}
      />
      <motion.circle
        cx={12}
        cy={12}
        r={10}
        variants={variants.circle}
        initial="initial"
        animate={controls}
      />
    </motion.svg>
  );
}

function Compass(props: CompassProps) {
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
  Compass,
  Compass as CompassIcon,
  type CompassProps,
  type CompassProps as CompassIconProps,
};
