/**
 * The town sized to whatever room is left on a screen, so the words and
 * choices around it are never pushed off.
 */
import type { ComponentProps } from "react";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Town, TOWN } from "./Town";

export function FittedTown({
  minHeight,
  ...town
}: Omit<ComponentProps<typeof Town>, "width"> & { minHeight: number }) {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const width = Math.min(room.width, (room.height * TOWN.width) / TOWN.height);

  return (
    <View
      style={[s.room, { minHeight }]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setRoom({ width, height });
      }}
    >
      {width > 0 ? (
        <View style={s.fill}>
          <Town width={width} {...town} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  room: { flexGrow: 1, flexBasis: 0, alignSelf: "stretch" },
  // Out of the flow, so the drawing never changes the room it is sized from.
  fill: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});
