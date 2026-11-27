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

type ReplyProps = IconProps<keyof typeof animations>;

const animations = {
  default: {
    group: {
      initial: { x: 0 },
      animate: {
        x: [0, -2, 0],
        transition: { duration: 0.5, ease: 'easeInOut' },
      },
    },
  } satisfies Record<string, Variants>,
} as const;

function IconComponent({ size, ...props }: ReplyProps) {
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
      <motion.g variants={variants.group} initial="initial" animate={controls}>
        <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
        <path d="m9 17-5-5 5-5" />
      </motion.g>
    </motion.svg>
  );
}

function Reply(props: ReplyProps) {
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
  Reply,
  Reply as ReplyIcon,
  type ReplyProps,
  type ReplyProps as ReplyIconProps,
};
