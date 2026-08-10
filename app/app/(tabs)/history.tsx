import { useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { appColors, getHomeLayoutStyles } from "@/styles/global";
import Background from "../../components/Background";
import { useSession } from "@/hooks/useSession";
import type { DayRow } from "@/api";

export default function HistoryScreen() {
    const { days: rows, studyDays, online } = useSession();
    const points = [...rows]
        .filter((r) => r.day_number >= 1 && r.day_number <= studyDays)
        .sort((a, b) => a.day_number - b.day_number);

    const { width, height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { styles } = getHomeLayoutStyles(
        width,
        height,
        insets.top,
        insets.bottom
    );

    const [graphSize, setGraphSize] = useState({
        width: 0,
        height: 0,
    });

    const handleGraphLayout = (event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setGraphSize({
            width,
            height,
        });
    };

    return (
        <Background>
            <View style={styles.screen}>
                <View style={chartStyles.card}>
                    <View style={[chartStyles.content, online ? null : chartStyles.dimmed]}>
                        <Text style={chartStyles.title}>Step History</Text>

                        <View
                            style={chartStyles.graphWrapper}
                            onLayout={handleGraphLayout}
                        >
                            {graphSize.width > 0 && graphSize.height > 0 ? (
                                <StepLineGraph
                                    width={graphSize.width}
                                    height={graphSize.height}
                                    studyDays={studyDays}
                                    points={points}
                                />
                            ) : null}
                        </View>

                        <View style={chartStyles.legend}>
                            <Text style={chartStyles.companionLegend}>● Companion</Text>
                            <Text style={chartStyles.playerLegend}>● You</Text>
                        </View>
                    </View>

                    {online ? null : (
                        <View style={chartStyles.offline}>
                            <MaterialIcons name="wifi-off" size={34} color="#ffffff" />
                            <Text style={chartStyles.offlineText}>
                                Please connect to the internet
                            </Text>
                        </View>
                    )}
                </View>
            </View>
        </Background>
    );
}

type StepLineGraphProps = {
    width: number;
    height: number;
    studyDays: number;
    points: DayRow[];
};

function StepLineGraph({ width, height, studyDays, points }: StepLineGraphProps) {
    const paddingLeft = 54;
    const paddingRight = 18;
    const paddingTop = 20;
    const paddingBottom = 42;

    const graphWidth = width - paddingLeft - paddingRight;
    const graphHeight = height - paddingTop - paddingBottom;

    const days = Array.from({ length: studyDays }, (_, i) => i + 1);
    const allSteps = points.flatMap((p) => [p.companion_steps, p.user_steps]);

    const maxSteps = allSteps.length
        ? Math.max(1000, Math.ceil(Math.max(...allSteps) / 1000) * 1000)
        : 10000;
    const minSteps = allSteps.length
        ? Math.max(0, Math.floor(Math.min(...allSteps) / 1000) * 1000 - 1000)
        : 0;

    const stepRange = maxSteps - minSteps;
    const yStep = stepRange <= 6000 ? 1000 : 2000;

    const yLabels = [];

    for (let value = minSteps; value <= maxSteps; value += yStep) {
        yLabels.push(value);
    }

    if (!yLabels.includes(maxSteps)) {
        yLabels.push(maxSteps);
    }

    const yAxisLabelX = 14;
    const yAxisLabelY = paddingTop + graphHeight / 2;

    const getX = (day: number) => {
        return paddingLeft + ((day - 1) / Math.max(1, studyDays - 1)) * graphWidth;
    };

    const getY = (steps: number) => {
        return (
            paddingTop +
            graphHeight -
            ((steps - minSteps) / (maxSteps - minSteps)) * graphHeight
        );
    };

    const getPoints = (pick: (r: DayRow) => number) => {
        return points.map((r) => `${getX(r.day_number)},${getY(pick(r))}`).join(" ");
    };

    return (
        <Svg width={width} height={height}>
            {/* Horizontal grid lines and y-axis labels */}
            {yLabels.map((value) => (
                <View key={value}>
                    <Line
                        x1={paddingLeft}
                        y1={getY(value)}
                        x2={paddingLeft + graphWidth}
                        y2={getY(value)}
                        stroke="#dddddd"
                        strokeWidth={1}
                    />

                    <SvgText
                        x={paddingLeft - 8}
                        y={getY(value) + 4}
                        fontSize="11"
                        textAnchor="end"
                    >
                        {value.toLocaleString()}
                    </SvgText>
                </View>
            ))}

            {/* Y axis */}
            <Line
                x1={paddingLeft}
                y1={paddingTop}
                x2={paddingLeft}
                y2={paddingTop + graphHeight}
                strokeWidth={2}
            />

            {/* X axis */}
            <Line
                x1={paddingLeft}
                y1={paddingTop + graphHeight}
                x2={paddingLeft + graphWidth}
                y2={paddingTop + graphHeight}
                strokeWidth={2}
            />

            {/* X labels */}
            {days.map((day) => (
                <SvgText
                    key={day}
                    x={getX(day)}
                    y={paddingTop + graphHeight + 22}
                    fontSize="11"
                    textAnchor="middle"
                >
                    {day}
                </SvgText>
            ))}

            {/* Companion line */}
            <Polyline
                points={getPoints((r) => r.companion_steps)}
                fill="none"
                stroke={appColors.companionPrimary}
                strokeWidth={3}
            />

            {/* Player line */}
            <Polyline
                points={getPoints((r) => r.user_steps)}
                fill="none"
                stroke={appColors.playerPrimary}
                strokeWidth={3}
            />

            {/* Companion dots */}
            {points.map((r) => (
                <Circle
                    key={`companion-${r.day_number}`}
                    cx={getX(r.day_number)}
                    cy={getY(r.companion_steps)}
                    r={4}
                    fill={appColors.companionPrimary}
                />
            ))}

            {/* Player dots */}
            {points.map((r) => (
                <Circle
                    key={`player-${r.day_number}`}
                    cx={getX(r.day_number)}
                    cy={getY(r.user_steps)}
                    r={4}
                    fill={appColors.playerPrimary}
                />
            ))}

            {/* X-axis label */}
            <SvgText
                x={paddingLeft + graphWidth / 2}
                y={height - 8}
                fontSize="12"
                textAnchor="middle"
            >
                Day
            </SvgText>

            {/* Y-axis label */}
            <SvgText
                x={yAxisLabelX}
                y={yAxisLabelY}
                fontSize="12"
                textAnchor="middle"
                transform={`rotate(-90 ${yAxisLabelX} ${yAxisLabelY})`}
            >
                Steps
            </SvgText>
        </Svg>
    );
}

const chartStyles = StyleSheet.create({
    card: {
        flex: 1,
        width: "100%",
        backgroundColor: "rgba(255, 255, 255, 0.92)",
        borderRadius: 18,
        paddingTop: 16,
        paddingBottom: 12,
        paddingHorizontal: 10,
        borderWidth: 3,
        borderColor: appColors.playerSecondary,
    },

    title: {
        fontSize: 24,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 8,
    },

    graphWrapper: {
        flex: 1,
        width: "100%",
    },

    empty: {
        flex: 1,
        textAlign: "center",
        textAlignVertical: "center",
        color: "#555555",
        paddingHorizontal: 24,
    },

    content: {
        flex: 1,
    },

    dimmed: {
        opacity: 0.25,
    },

    offline: {
        ...StyleSheet.absoluteFillObject,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingHorizontal: 24,
        backgroundColor: "rgba(0,0,0,0.35)",
        borderRadius: 15,
    },

    offlineText: {
        color: "#ffffff",
        fontSize: 16,
        fontWeight: "600",
        textAlign: "center",
    },

    legend: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 20,
        marginTop: 8,
    },

    companionLegend: {
        color: appColors.companionPrimary,
        fontWeight: "bold",
    },

    playerLegend: {
        color: appColors.playerPrimary,
        fontWeight: "bold",
    },
});