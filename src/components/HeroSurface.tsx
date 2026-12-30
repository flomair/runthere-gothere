import { Box, type BoxProps } from '@mui/material';
import { motion } from 'motion/react';
import { C } from '../theme';

/**
 * The app's signature surface, solid navy with
 * white text. Used for the journey hero, the start page and shared/public journey headers.
 */
export default function HeroSurface({ children, sx, ...rest }: BoxProps & { seed?: number }) {
  const { seed: _seed, ...props } = rest as typeof rest & { seed?: number };
  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '10px',
        color: '#fff',
        background: C.heroBg,
        isolation: 'isolate',
        ...sx,
      }}
      {...props}
    >
      {children}
    </Box>
  );
}
