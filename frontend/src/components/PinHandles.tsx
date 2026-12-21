import { Position, type Node } from "@xyflow/react";

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];
const handleStyle = { width: 5, height: 5 };

// Full-graph cards have fixed dimensions. Supply the same side centres as
// the rendered handles so offscreen cards need no initial DOM pass.
export function pinHandles(width: number, height: number): Node["handles"] {
  const centres = {
    [Position.Top]: [width / 2, 0],
    [Position.Right]: [width, height / 2],
    [Position.Bottom]: [width / 2, height],
    [Position.Left]: [0, height / 2],
  };
  return SIDES.flatMap((position) => {
    const [x, y] = centres[position];
    return (["source", "target"] as const).map((type) => ({
      id: `${type}-${position}`,
      type,
      position,
      x: x - handleStyle.width / 2,
      y: y - handleStyle.height / 2,
      ...handleStyle,
    }));
  });
}

// This board never creates connections by dragging. React Flow measures
// .source and .target on resize using these two data attributes. Keep that
// DOM contract without subscribing eight interactive Handles per card to
// every viewport update. Check edge attachment when upgrading React Flow.
const anchors = SIDES.flatMap((side) =>
  (["target", "source"] as const).map((type) => (
    <span
      key={`${type}-${side}`}
      aria-hidden="true"
      className={`react-flow__handle react-flow__handle-${side} ${type}`}
      data-handleid={`${type}-${side}`}
      data-handlepos={side}
      style={handleStyle}
    />
  )),
);

export function PinHandles() {
  return <>{anchors}</>;
}
