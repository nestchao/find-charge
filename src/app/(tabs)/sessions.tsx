import { FlatList, StyleSheet, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useChargingSession } from '@/hooks/use-charging-session';
import type { ChargingSession } from '@/types/database';

function SessionCard({ session }: { session: ChargingSession }) {
  const isPaid = session.payment_status === 'paid';
  const stopped = session.status === 'stopped' || session.status === 'completed';

  const statusColor = isPaid
    ? '#22c55e'
    : stopped
      ? '#f59e0b'
      : '#3b82f6';

  const statusLabel = isPaid
    ? 'Paid'
    : stopped
      ? 'Unpaid'
      : 'Active';

  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.cardContent}>
        <ThemedText style={styles.stationName} numberOfLines={1}>
          {session.station_name ?? `Station #${session.station_id}`}
        </ThemedText>

        <ThemedText themeColor="textSecondary" style={styles.address} numberOfLines={1}>
          {session.station_address ?? ''}
        </ThemedText>

        <View style={styles.meta}>
          {session.energy_kwh != null && (
            <ThemedText style={styles.metaText}>
              {session.energy_kwh.toFixed(1)} kWh
            </ThemedText>
          )}
          {session.total_cost != null && (
            <ThemedText style={styles.metaText}>
              RM {session.total_cost.toFixed(2)}
            </ThemedText>
          )}
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <ThemedText style={styles.statusText}>{statusLabel}</ThemedText>
          </View>
        </View>
      </View>
    </ThemedView>
  );
}

export default function SessionsScreen() {
  const { sessions, loading, refresh } = useChargingSession();

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <ThemedText type="subtitle">My Sessions</ThemedText>
      </SafeAreaView>

      {loading ? (
        <ThemedView style={styles.centered}>
          <ActivityIndicator size="small" />
        </ThemedView>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <SessionCard session={item} />}
          contentContainerStyle={styles.list}
          onRefresh={refresh}
          refreshing={loading}
          ListEmptyComponent={
            <ThemedView style={styles.centered}>
              <ThemedText themeColor="textSecondary">
                No charging sessions yet
              </ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.hint}>
                Start charging at a station to see it here
              </ThemedText>
            </ThemedView>
          }
        />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  header: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  list: {
    paddingBottom: 120,
  },
  card: {
    padding: Spacing.three,
    borderRadius: Spacing.two,
    marginHorizontal: Spacing.three,
    marginVertical: Spacing.half,
  },
  cardContent: {
    gap: Spacing.one,
  },
  stationName: {
    fontWeight: '600',
  },
  address: {
    fontSize: 13,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 'auto',
  },
  statusText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  hint: {
    fontSize: 13,
    textAlign: 'center',
  },
});
