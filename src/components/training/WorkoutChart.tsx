import { Box } from '@mui/material';
import { type Block, segmentSeconds } from '../../lib/training';
import { ZONE } from './look';

/** The run as bars: width = time, height = effort. */
export default function WorkoutChart({ blocks, ref10kS, height = 96 }: { blocks: Block[]; ref10kS?: number; height?: number }) {
  const segs = blocks.flatMap((b) => Array.from({ length: b.reps }, (_, i) => [b.work, ...(b.rest && i < b.reps - 1 ? [b.rest] : [])]).flat());
  const secs = segs.map((s) => Math.max(segmentSeconds(s, ref10kS), 1));
  const total = secs.reduce((a, b) => a + b, 0);
  const W = 1000;
  const gap = segs.length > 40 ? 1 : 3;
  let x = 0;
  return (
    <Box component="svg" viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" role="img" aria-hidden sx={{ width: '100%', height, display: 'block' }}>
      {segs.map((s, i) => {
        const w = Math.max(2, (secs[i] / total) * W - gap);
        const h = Math.max(6, ZONE[s.intensity].h * height);
        const r = <rect key={i} x={x} y={height - h} width={w} height={h} rx={Math.min(6, w / 2)} fill={ZONE[s.intensity].color} />;
        x += (secs[i] / total) * W;
        return r;
      })}
    </Box>
  );
}
