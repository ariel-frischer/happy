import * as React from 'react';
import { Platform, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { Typography } from '@/constants/Typography';
import { useAllMachines, useSetting } from '@/sync/storage';
import { selectProviderUsage } from '@/sync/providerUsage';
import { getUsageLimitDisplayPercentage } from '@/utils/sessionStatusBar';
import { ProviderIcon } from './ProviderIcon';

const ICON_SIZE = 11;

/** Weekly quota per main provider, bar-style: icon + percent. */
export const ProviderUsageStrip = React.memo(function ProviderUsageStrip() {
    const { theme } = useUnistyles();
    const machines = useAllMachines();
    const showRemaining = useSetting('usageLimitShowRemaining');
    const usage = React.useMemo(() => selectProviderUsage(machines), [machines]);
    if (!usage) return null;

    return (
        <View style={styles.row} testID="provider-usage-strip">
            {usage.providers.map((provider) => (
                <View key={provider.id} style={styles.item}>
                    {provider.id === 'opencode'
                        ? <Ionicons name="code-slash-outline" size={ICON_SIZE} color={theme.colors.textSecondary} />
                        : <ProviderIcon kind={provider.id} size={ICON_SIZE} />}
                    <Text style={[styles.text, provider.percent >= 90 && { color: theme.colors.warningCritical }]}>
                        {`${Math.round(getUsageLimitDisplayPercentage(provider.percent, showRemaining))}%`}
                    </Text>
                </View>
            ))}
        </View>
    );
});

const styles = StyleSheet.create((theme) => ({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
    },
    text: {
        ...Typography.default(),
        fontSize: Platform.OS === 'web' ? 12 : 11,
        fontWeight: '500',
        lineHeight: 16,
        color: theme.colors.textSecondary,
        fontVariant: ['tabular-nums'],
    },
}));
