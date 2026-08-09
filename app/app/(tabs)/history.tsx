import { useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";
import { appColors, getHomeLayoutStyles } from "@/styles/global";
import Background from "../../components/Background";
import { useSession } from "@/hooks/useSession";

export default function HistoryScreen() {
    const { days: rows } = useSession();
    const ordered = [...rows].sort((a, b) => a.day_number - b.day_number);
    const days = ordered.map((r) => r.day_number);
    const companionSteps = ordered.map((r) => r.companion_steps);
    const playerSteps = ordered.map((r) => r.user_steps);
    // A polyline needs two points, and getX divides by days.length - 1.
    const hasData = ordered.length >= 2;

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
                    <Text style={chartStyles.title}>Step History</Text>

                    <View
                        style={chartStyles.graphWrapper}
                        onLayout={handleGraphLayout}
                    >
                        {graphSize.width > 0 && graphSize.height > 0 && hasData ? (
                            <StepLineGraph
                                width={graphSize.width}
                                height={graphSize.height}
                                days={days}
                                companionSteps={companionSteps}
                                playerSteps={playerSteps}
                            />
                        ) : (
                            <Text style={chartStyles.empty}>
                                Your step history appears here once the study is under way.
                            </Text>
                        )}
                    </View>

                    <View style={chartStyles.legend}>
                        <Text style={chartStyles.companionLegend}>● Companion</Text>
                        <Text style={chartStyles.playerLegend}>● You</Text>
                    </View>
                </View>
            </View>
        </Background>
    );
}

type StepLineGraphProps = {
    width: number;
    height: number;
    days: number[];
    companionSteps: number[];
    playerSteps: number[];
};

function StepLineGraph({
                           width,
                           height,
                           days,
                           companionSteps,
                           playerSteps,
                       }: StepLineGraphProps) {
    const paddingLeft = 54;
    const paddingRight = 18;
    const paddingTop = 20;
    const paddingBottom = 42;

    const graphWidth = width - paddingLeft - paddingRight;
    const graphHeight = height - paddingTop - paddingBottom;

    const allSteps = [...companionSteps, ...playerSteps];

    const maxSteps = Math.ceil(Math.max(...allSteps) / 1000) * 1000;
    const minSteps = Math.max(0, Math.floor(Math.min(...allSteps) / 1000) * 1000 - 1000);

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

    const getX = (index: number) => {
        return paddingLeft + (index / (days.length - 1)) * graphWidth;
    };

    const getY = (steps: number) => {
        return (
            paddingTop +
            graphHeight -
            ((steps - minSteps) / (maxSteps - minSteps)) * graphHeight
        );
    };

    const getPoints = (steps: number[]) => {
        return steps
            .map((step, index) => `${getX(index)},${getY(step)}`)
            .join(" ");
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
            {days.map((day, index) => (
                <SvgText
                    key={day}
                    x={getX(index)}
                    y={paddingTop + graphHeight + 22}
                    fontSize="11"
                    textAnchor="middle"
                >
                    {day}
                </SvgText>
            ))}

            {/* Companion line */}
            <Polyline
                points={getPoints(companionSteps)}
                fill="none"
                stroke={appColors.companionPrimary}
                strokeWidth={3}
            />

            {/* Player line */}
            <Polyline
                points={getPoints(playerSteps)}
                fill="none"
                stroke={appColors.playerPrimary}
                strokeWidth={3}
            />

            {/* Companion dots */}
            {companionSteps.map((step, index) => (
                <Circle
                    key={`companion-${index}`}
                    cx={getX(index)}
                    cy={getY(step)}
                    r={4}
                    fill={appColors.companionPrimary}
                />
            ))}

            {/* Player dots */}
            {playerSteps.map((step, index) => (
                <Circle
                    key={`player-${index}`}
                    cx={getX(index)}
                    cy={getY(step)}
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