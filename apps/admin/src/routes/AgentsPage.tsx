import { useState, type ReactNode } from 'react';
import { formatInHarare, formatUsd } from '@sc/shared';
import type {
  AdminAgentDetailDto,
  AdminAgentFilter,
  AdminAgentRowDto,
  AdminStoreSubscriptionRowDto,
} from '@sc/shared';
import {
  useAgentDetail,
  useAgents,
  useGrantAgentDays,
  useRecordAgentPayment,
  useSetAgentStatus,
  useSetAgentVerification,
  useStoreSubscriptions,
} from '../api/agents';
import { ApiError } from '../api/client';
import { Pager, SearchBox } from '../components/Pager';
import { Badge } from '../components/Badge';
import { Button } from '../components/ui/Button';
import { SelectField, TextField } from '../components/ui/Field';
import { useAuthStore } from '../state/authStore';

const muted = 'text-neutral-600 dark:text-dark-muted';
const errorText = 'text-sm text-accent-700 dark:text-dark-accent';
const heading = 'mb-2 text-sm font-semibold text-neutral-900 dark:text-dark-text';
const DATE = 'd MMM yyyy';
const DATE_TIME = 'd MMM yyyy HH:mm';

const FILTERS: { label: string; value: AdminAgentFilter | undefined }[] = [
  { label: 'All', value: undefined },
  { label: 'Subscribed', value: 'active' },
  { label: 'Lapsed', value: 'lapsed' },
  { label: 'Never paid', value: 'never' },
  { label: 'Suspended', value: 'suspended' },
];

const STORE_STATUS_LABELS: Record<string, string> = {
  active: 'Active',
  grace: 'Payment problem (grace period)',
  on_hold: 'On hold (payment failed)',
  paused: 'Paused',
  pending: 'Pending',
  expired: 'Expired',
  revoked: 'Refunded or revoked',
};

const PLATFORM_LABELS: Record<string, string> = {
  google_play: 'Google Play',
  app_store: 'App Store',
};

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

function Segmented<T extends string | undefined>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-full bg-neutral-100 p-1 dark:bg-white/5">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          onClick={() => {
            onChange(o.value);
          }}
          className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
            value === o.value
              ? 'bg-white text-neutral-900 shadow-sm dark:bg-dark-surface dark:text-dark-text'
              : 'text-neutral-600 hover:text-neutral-900 dark:text-dark-muted dark:hover:text-dark-text'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ActionCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-neutral-50 p-4 dark:bg-white/5">
      <p className="mb-3 text-sm font-semibold text-neutral-900 dark:text-dark-text">{title}</p>
      {children}
    </div>
  );
}

function subscriptionText(row: AdminAgentRowDto): string {
  if (!row.subscriptionPaidUntil) return 'Never subscribed';
  return `${row.subscriptionActive ? 'Paid until' : 'Ended'} ${formatInHarare(row.subscriptionPaidUntil, DATE_TIME)}`;
}

// --- Actions ----------------------------------------------------------------

function StatusForm({ detail }: { detail: AdminAgentDetailDto }) {
  const { agent } = detail;
  const suspended = agent.status === 'suspended';
  const action = useSetAgentStatus(agent.agentId);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const renewing = detail.storeSubscriptions.some(
    (s) => s.autoRenewing && (s.status === 'active' || s.status === 'grace'),
  );

  const submit = () => {
    if (!note.trim()) {
      setError('Add a reason.');
      return;
    }
    setError(null);
    action.mutate(
      { status: suspended ? 'active' : 'suspended', note: note.trim() },
      {
        onSuccess: () => {
          setNote('');
        },
        onError: (err) => {
          setError(errorMessage(err, 'Could not save.'));
        },
      },
    );
  };

  return (
    <ActionCard title={suspended ? 'Reinstate this agent' : 'Suspend this agent'}>
      <p className={`mb-3 text-xs ${muted}`}>
        {suspended
          ? 'They can earn, cash out and subscribe again. Coins they already hold are kept.'
          : "They keep their coins and history but can't earn, cash out or subscribe until reinstated. They get a notification."}
      </p>
      {!suspended && renewing ? (
        <p className={`mb-3 text-xs ${errorText}`}>
          Their Google Play subscription keeps renewing while they are suspended. Cancel or refund
          it in Play Console (Order management) if it should stop.
        </p>
      ) : null}
      <TextField
        label="Reason"
        placeholder={suspended ? 'Why they are reinstated' : 'Why they are suspended'}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      {error ? <p className={`mb-3 ${errorText}`}>{error}</p> : null}
      <Button
        variant={suspended ? 'primary' : 'danger'}
        onClick={submit}
        disabled={action.isPending}
      >
        {action.isPending ? 'Saving…' : suspended ? 'Reinstate' : 'Suspend'}
      </Button>
    </ActionCard>
  );
}

function VerificationForm({ detail }: { detail: AdminAgentDetailDto }) {
  const { agent } = detail;
  const verified = agent.verificationStatus === 'verified';
  const action = useSetAgentVerification(agent.agentId);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!note.trim()) {
      setError('Add a reason.');
      return;
    }
    setError(null);
    action.mutate(
      { verificationStatus: verified ? 'unverified' : 'verified', note: note.trim() },
      {
        onSuccess: () => {
          setNote('');
        },
        onError: (err) => {
          setError(errorMessage(err, 'Could not save.'));
        },
      },
    );
  };

  return (
    <ActionCard title={verified ? 'Remove verification' : 'Mark as verified'}>
      <p className={`mb-3 text-xs ${muted}`}>
        {verified
          ? 'For a mistake or a fake identity. It applies to their whole account, stylist profile included.'
          : 'For someone checked in person. Agents who uploaded documents are reviewed on the Verifications page. Verifying a recruit who has paid pays their recruiter.'}
      </p>
      <TextField
        label="Reason"
        placeholder={verified ? 'Why verification is removed' : 'How they were checked'}
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      {error ? <p className={`mb-3 ${errorText}`}>{error}</p> : null}
      <Button
        variant={verified ? 'danger' : 'secondary'}
        onClick={submit}
        disabled={action.isPending}
      >
        {action.isPending ? 'Saving…' : verified ? 'Remove verification' : 'Mark verified'}
      </Button>
    </ActionCard>
  );
}

function PaymentForm({ detail }: { detail: AdminAgentDetailDto }) {
  const { agent, subscriptionPriceUsdCents: price, subscriptionCycleDays: cycleDays } = detail;
  const record = useRecordAgentPayment(agent.agentId);
  const [cycles, setCycles] = useState(1);
  const [amount, setAmount] = useState(String(price / 100));
  const [method, setMethod] = useState<'cash' | 'bank'>('cash');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const cents = Math.round(Number(amount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) {
      setError('Enter the amount received.');
      return;
    }
    if (!note.trim()) {
      setError('Add a note, for example a receipt number.');
      return;
    }
    setError(null);
    record.mutate(
      { method, cycles, amountUsdCents: cents, note: note.trim() },
      {
        onSuccess: () => {
          setNote('');
        },
        onError: (err) => {
          setError(errorMessage(err, 'Could not record the payment.'));
        },
      },
    );
  };

  return (
    <ActionCard title="Record a subscription payment">
      <p className={`mb-3 text-xs ${muted}`}>
        Money paid to staff by cash or bank transfer. Cover is added from today, or from their
        current paid-until date if later. A first payment by a recruit pays their recruiter.
      </p>
      <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-3">
        <SelectField
          label="Covers"
          value={String(cycles)}
          onChange={(e) => {
            const next = Number(e.target.value);
            setCycles(next);
            setAmount(String((price * next) / 100));
          }}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n === 1 ? `${String(cycleDays)} days` : `${String(n)} × ${String(cycleDays)} days`}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Amount received (USD)"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
          }}
        />
        <SelectField
          label="Paid by"
          value={method}
          onChange={(e) => {
            setMethod(e.target.value as typeof method);
          }}
        >
          <option value="cash">Cash</option>
          <option value="bank">Bank transfer</option>
        </SelectField>
      </div>
      <TextField
        label="Note"
        placeholder="Receipt number, who took it"
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
        }}
      />
      {error ? <p className={`mb-3 ${errorText}`}>{error}</p> : null}
      <Button onClick={submit} disabled={record.isPending}>
        {record.isPending ? 'Recording…' : 'Record payment'}
      </Button>
    </ActionCard>
  );
}

function GrantForm({ detail }: { detail: AdminAgentDetailDto }) {
  const grant = useGrantAgentDays(detail.agent.agentId);
  const [days, setDays] = useState('7');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const n = Number(days);
    if (!Number.isInteger(n) || n < 1 || n > 365) {
      setError('Enter between 1 and 365 days.');
      return;
    }
    if (!note.trim()) {
      setError('Add a reason.');
      return;
    }
    setError(null);
    grant.mutate(
      { days: n, note: note.trim() },
      {
        onSuccess: () => {
          setNote('');
        },
        onError: (err) => {
          setError(errorMessage(err, 'Could not grant the days.'));
        },
      },
    );
  };

  return (
    <ActionCard title="Grant free days (owners only)">
      <p className={`mb-3 text-xs ${muted}`}>
        Cover with no payment, for goodwill or after an outage. It doesn&apos;t pay a recruiter by
        itself, but a recruit who has had any cover counts as paid when they are later verified.
      </p>
      <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-[120px_1fr]">
        <TextField
          label="Days"
          inputMode="numeric"
          value={days}
          onChange={(e) => {
            setDays(e.target.value);
          }}
        />
        <TextField
          label="Reason"
          placeholder="Why the days are given"
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
          }}
        />
      </div>
      {error ? <p className={`mb-3 ${errorText}`}>{error}</p> : null}
      <Button variant="secondary" onClick={submit} disabled={grant.isPending}>
        {grant.isPending ? 'Granting…' : 'Grant days'}
      </Button>
    </ActionCard>
  );
}

// --- Detail -----------------------------------------------------------------

function Table({ headings, rows }: { headings: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className={muted}>
          <tr>
            {headings.map((h) => (
              <th key={h} className="px-2 py-1 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-neutral-900 dark:text-dark-text">
          {rows.map((cells, i) => (
            <tr key={i} className="border-t border-neutral-200 dark:border-dark-border">
              {cells.map((cell, j) => (
                <td key={j} className="px-2 py-1">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({
  title,
  empty,
  children,
}: {
  title: string;
  empty: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <h3 className={heading}>{title}</h3>
      {empty ? <p className={`text-sm ${muted}`}>None yet.</p> : children}
    </div>
  );
}

function paymentMethod(provider: string, channel: string | null): string {
  if (provider === 'manual') return channel === 'bank' ? 'Bank (staff)' : 'Cash (staff)';
  return channel ? `${channel} (${provider})` : provider;
}

function AgentDetail({ agentId }: { agentId: string }) {
  const role = useAuthStore((s) => s.admin?.role);
  const { data, isLoading, isError } = useAgentDetail(agentId);
  if (isLoading) return <p className={`mt-4 text-sm ${muted}`}>Loading…</p>;
  if (isError || !data)
    return <p className={`mt-4 ${errorText}`}>Couldn&apos;t load this agent.</p>;
  const support = role === 'owner' || role === 'support';
  const finance = role === 'owner' || role === 'finance';

  return (
    <div className="mt-4 space-y-5">
      <p className={`text-sm ${muted}`}>
        Joined {formatInHarare(data.agent.joinedAt, DATE)} · {data.agent.agentCoins} agent coins ·
        recruits: {data.referralCounts.paid} rewarded, {data.referralCounts.pending} pending
      </p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {finance ? <PaymentForm detail={data} /> : null}
        {role === 'owner' ? <GrantForm detail={data} /> : null}
        {support ? <StatusForm detail={data} /> : null}
        {support ? <VerificationForm detail={data} /> : null}
      </div>

      <Section
        title="Google Play / App Store subscription"
        empty={data.storeSubscriptions.length === 0}
      >
        <Table
          headings={['Store', 'Product', 'Status', 'Renews', 'Expires', 'Latest order']}
          rows={data.storeSubscriptions.map((s) => [
            PLATFORM_LABELS[s.platform] ?? s.platform,
            s.productId,
            STORE_STATUS_LABELS[s.status] ?? s.status,
            s.autoRenewing ? 'Yes' : 'No',
            s.expiresAt ? formatInHarare(s.expiresAt, DATE_TIME) : '—',
            s.latestOrderId ?? '—',
          ])}
        />
      </Section>

      <Section
        title={`Payments (latest ${String(data.payments.length)})`}
        empty={data.payments.length === 0}
      >
        <Table
          headings={['Date', 'Method', 'Status', 'Amount', 'Reference']}
          rows={data.payments.map((p) => [
            formatInHarare(p.createdAt, DATE_TIME),
            paymentMethod(p.provider, p.channel),
            p.status,
            formatUsd(p.amountUsdCents),
            p.reference ?? '—',
          ])}
        />
      </Section>

      <Section title="Recruits" empty={data.referrals.length === 0}>
        <Table
          headings={['Joined', 'Name', 'Reward', 'Coins']}
          rows={data.referrals.map((r) => [
            formatInHarare(r.createdAt, DATE),
            r.referredName,
            r.status === 'paid' ? 'Paid' : 'Waiting (verified and paid)',
            r.coinsAwarded,
          ])}
        />
      </Section>

      <Section title="Staff actions" empty={data.actions.length === 0}>
        <Table
          headings={['When', 'Who', 'What']}
          rows={data.actions.map((a) => [
            formatInHarare(a.at, DATE_TIME),
            a.adminName ?? '—',
            a.action.replace(/^AGENTS /, ''),
          ])}
        />
      </Section>
    </div>
  );
}

function AgentRow({
  row,
  open,
  onToggle,
  note,
}: {
  row: AdminAgentRowDto;
  open: boolean;
  onToggle: () => void;
  note?: string;
}) {
  return (
    <div className="px-5 py-4">
      {note ? <p className={`mb-2 text-xs ${muted}`}>{note}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="font-medium text-neutral-900 dark:text-dark-text">
            {row.displayName} · {row.phone}
          </p>
          <p className={`mt-0.5 text-sm ${muted}`}>
            Code {row.referralCode} · {subscriptionText(row)}
            {row.storeStatus
              ? ` · Google Play: ${STORE_STATUS_LABELS[row.storeStatus] ?? row.storeStatus}`
              : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {row.status === 'suspended' ? <Badge label="Suspended" tone="dark" /> : null}
          {row.verificationStatus !== 'verified' ? (
            <Badge label="Not verified" tone="accent" />
          ) : null}
          <Badge
            label={row.subscriptionActive ? 'Subscribed' : 'Not subscribed'}
            tone={row.subscriptionActive ? 'neutral' : 'accent'}
          />
          <Button variant="secondary" onClick={onToggle}>
            {open ? 'Close' : 'Open'}
          </Button>
        </div>
      </div>
      {open ? <AgentDetail agentId={row.agentId} /> : null}
    </div>
  );
}

function AgentsList() {
  const [filter, setFilter] = useState<AdminAgentFilter | undefined>(undefined);
  const [offset, setOffset] = useState(0);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, isLoading, isError } = useAgents({ filter, q, offset });
  // After an action (say, reinstating someone under "Suspended") the agent can
  // drop out of the list. Keep them pinned at the top so the result stays visible.
  const openDetail = useAgentDetail(openId);
  const pinned =
    openId !== null && data && !data.items.some((r) => r.agentId === openId)
      ? openDetail.data?.agent
      : undefined;
  const toggle = (agentId: string) => {
    setOpenId((cur) => (cur === agentId ? null : agentId));
  };
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          options={FILTERS}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setOffset(0);
            setOpenId(null);
          }}
        />
        <SearchBox
          placeholder="Search name, phone or referral code"
          onSearch={(value) => {
            // The box reports its initial empty value on mount; only a real
            // change of search should reset the page and close the open agent.
            if (value === q) return;
            setQ(value);
            setOffset(0);
            setOpenId(null);
          }}
        />
      </div>
      {isLoading ? <p className={`text-sm ${muted}`}>Loading…</p> : null}
      {isError ? <p className={errorText}>Couldn&apos;t load agents.</p> : null}
      {!isLoading && data?.items.length === 0 && !pinned ? (
        <p className={`text-sm ${muted}`}>No agents found.</p>
      ) : null}
      <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 dark:divide-dark-border dark:border-dark-border">
        {pinned ? (
          <AgentRow
            key={pinned.agentId}
            row={pinned}
            open
            onToggle={() => {
              setOpenId(null);
            }}
            note="No longer matches this filter. Shown until you close it."
          />
        ) : null}
        {data?.items.map((row) => (
          <AgentRow
            key={row.agentId}
            row={row}
            open={openId === row.agentId}
            onToggle={() => {
              toggle(row.agentId);
            }}
          />
        ))}
      </div>
      {data ? (
        <Pager offset={offset} shown={data.items.length} total={data.total} onChange={setOffset} />
      ) : null}
    </div>
  );
}

const STORE_FILTERS: { label: string; value: string | undefined }[] = [
  { label: 'All', value: undefined },
  { label: 'Active', value: 'active' },
  { label: 'Payment problem', value: 'grace' },
  { label: 'On hold', value: 'on_hold' },
  { label: 'Expired', value: 'expired' },
  { label: 'Refunded', value: 'revoked' },
];

function StoreRow({ row }: { row: AdminStoreSubscriptionRowDto }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <p className="font-medium text-neutral-900 dark:text-dark-text">
          {row.displayName} · {row.phone}
        </p>
        <p className={`mt-0.5 text-sm ${muted}`}>
          {PLATFORM_LABELS[row.platform] ?? row.platform} · {row.productId} ·{' '}
          {row.expiresAt
            ? `${row.autoRenewing ? 'renews' : 'ends'} ${formatInHarare(row.expiresAt, DATE_TIME)}`
            : 'no expiry yet'}
          {row.latestOrderId ? ` · order ${row.latestOrderId}` : ''}
        </p>
      </div>
      <Badge
        label={STORE_STATUS_LABELS[row.status] ?? row.status}
        tone={row.status === 'active' ? 'neutral' : 'accent'}
      />
    </div>
  );
}

function StoreSubscriptionsList() {
  const [status, setStatus] = useState<string | undefined>(undefined);
  const [offset, setOffset] = useState(0);
  const [q, setQ] = useState('');
  const { data, isLoading, isError } = useStoreSubscriptions({ status, q, offset });
  return (
    <div>
      <p className={`mb-4 text-sm ${muted}`}>
        Subscriptions bought in the app through Google Play, as the store last reported them.
        Refunds and cancellations are made in Play Console; this list updates when Play tells us.
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          options={STORE_FILTERS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setOffset(0);
          }}
        />
        <SearchBox
          placeholder="Search name, phone or order id"
          onSearch={(value) => {
            setQ(value);
            setOffset(0);
          }}
        />
      </div>
      {isLoading ? <p className={`text-sm ${muted}`}>Loading…</p> : null}
      {isError ? <p className={errorText}>Couldn&apos;t load store subscriptions.</p> : null}
      {!isLoading && data?.items.length === 0 ? (
        <p className={`text-sm ${muted}`}>No store subscriptions.</p>
      ) : null}
      <div className="divide-y divide-neutral-200 rounded-2xl border border-neutral-200 dark:divide-dark-border dark:border-dark-border">
        {data?.items.map((row) => (
          <StoreRow key={row.id} row={row} />
        ))}
      </div>
      {data ? (
        <Pager offset={offset} shown={data.items.length} total={data.total} onChange={setOffset} />
      ) : null}
    </div>
  );
}

export function AgentsPage() {
  const [tab, setTab] = useState<'agents' | 'store'>('agents');
  return (
    <div>
      <h1 className="mb-1 text-lg font-bold text-neutral-900 dark:text-dark-text">Agents</h1>
      <p className={`mb-6 text-sm ${muted}`}>
        Agents earn rewards for recruiting and for purchases made with their code, while their
        subscription is paid. Open an agent to see their payments and recruits, or to act on their
        account. Every change needs a reason and is logged against your name.
      </p>
      <div className="mb-5">
        <Segmented
          options={[
            { label: 'Agents', value: 'agents' as const },
            { label: 'Store subscriptions', value: 'store' as const },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === 'agents' ? <AgentsList /> : <StoreSubscriptionsList />}
    </div>
  );
}
