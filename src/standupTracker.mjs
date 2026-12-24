// @ts-check

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function createStandupTracker() {
  /** @type {Map<string, any>} */
  const entries = new Map();
  let seq = 1;

  return {
    // Req 1 & Req 2: Validated submission + duplicate (memberId, date) prevention
    submitStandup({ memberId, date, yesterday, today, blockerText = '' }) {
      if (!memberId || typeof memberId !== 'string' || !memberId.trim()) {
        throw new Error('INVALID_MEMBER_ID');
      }
      if (!date || !DATE_RE.test(date)) {
        throw new Error('INVALID_DATE: expected YYYY-MM-DD');
      }
      if (!yesterday?.trim() || !today?.trim()) {
        throw new Error('INVALID_STANDUP_FIELDS: yesterday and today are required');
      }

      const normalizedMember = memberId.trim();
      for (const existing of entries.values()) {
        if (existing.memberId === normalizedMember && existing.date === date) {
          throw new Error(`DUPLICATE_STANDUP: ${normalizedMember} already submitted for ${date}`);
        }
      }

      const cleanBlocker = typeof blockerText === 'string' ? blockerText.trim() : '';
      const entry = {
        id: `STD-${seq++}`,
        memberId: normalizedMember,
        date,
        yesterday: yesterday.trim(),
        today: today.trim(),
        blockerText: cleanBlocker,
        hasBlocker: cleanBlocker.length > 0,
        blockerResolved: false,
        resolution: null
      };
      entries.set(entry.id, entry);
      return structuredClone(entry);
    },

    // Req 3: Filter by date, memberId, or openBlockersOnly
    filterStandups({ date, memberId, openBlockersOnly = false } = {}) {
      return [...entries.values()]
        .filter((e) => {
          if (date && e.date !== date) return false;
          if (memberId && e.memberId !== memberId) return false;
          if (openBlockersOnly && (!e.hasBlocker || e.blockerResolved)) return false;
          return true;
        })
        .map((e) => structuredClone(e));
    },

    // Req 4: Resolve active blocker while preserving original blockerText
    resolveBlocker({ entryId, resolvedBy, resolutionNote, resolvedAt = new Date().toISOString() }) {
      const entry = entries.get(entryId);
      if (!entry) throw new Error(`ENTRY_NOT_FOUND: ${entryId}`);
      if (!entry.hasBlocker) throw new Error('NO_ACTIVE_BLOCKER');
      if (entry.blockerResolved) throw new Error('BLOCKER_ALREADY_RESOLVED');
      if (!resolvedBy?.trim() || !resolutionNote?.trim()) {
        throw new Error('INVALID_RESOLUTION: resolvedBy and resolutionNote are required');
      }

      entry.blockerResolved = true;
      entry.resolution = {
        resolvedBy: resolvedBy.trim(),
        resolvedAt,
        resolutionNote: resolutionNote.trim()
      };
      return structuredClone(entry);
    },

    // Req 5: Daily summary KPIs against team roster
    summarizeDailyStandup({ date, teamRoster = [] }) {
      if (!DATE_RE.test(date)) throw new Error('INVALID_DATE');
      const dayEntries = [...entries.values()].filter((e) => e.date === date);
      const submittedSet = new Set(dayEntries.map((e) => e.memberId));
      const openBlockersCount = dayEntries.filter((e) => e.hasBlocker && !e.blockerResolved).length;
      const missingMemberIds = teamRoster.filter((memberId) => !submittedSet.has(memberId));

      return {
        date,
        submittedCount: dayEntries.length,
        openBlockersCount,
        missingMemberIds
      };
    },

    // Spec 002 (Req 6): Per-member blocker history summary for 1-on-1s
    getMemberBlockerHistory(memberId) {
      if (!memberId || typeof memberId !== 'string' || !memberId.trim()) {
        throw new Error('INVALID_MEMBER_ID');
      }
      const normalized = memberId.trim();
      const memberEntries = [...entries.values()].filter((e) => e.memberId === normalized);
      const withBlockers = memberEntries.filter((e) => e.hasBlocker);
      const resolvedBlockers = withBlockers.filter((e) => e.blockerResolved).length;

      return {
        memberId: normalized,
        totalStandups: memberEntries.length,
        totalBlockers: withBlockers.length,
        openBlockers: withBlockers.length - resolvedBlockers,
        resolvedBlockers
      };
    }
  };
}
