'use client';

import { BellIcon, InfoIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { LocalDemoPill } from '@/components/layout/LocalDemoPill';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { IssueCategory, IssueStatus, LanguageCode } from '@/core/domain/types';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';

interface ColorSwatch {
  name: string;
  hex: string;
  oklch: string;
  bgClass: string;
  borderClass?: string;
}

const COLOR_SWATCHES: readonly ColorSwatch[] = [
  {
    name: 'Canvas',
    hex: '#F8FAFC',
    oklch: 'oklch(98.4% 0.003 247.9)',
    bgClass: 'bg-background',
    borderClass: 'border-border',
  },
  {
    name: 'Surface',
    hex: '#FFFFFF',
    oklch: 'oklch(100.0% 0.000 89.9)',
    bgClass: 'bg-card',
    borderClass: 'border-border',
  },
  {
    name: 'Primary Ink',
    hex: '#0F1E3A',
    oklch: 'oklch(23.9% 0.058 261.8)',
    bgClass: 'bg-foreground',
  },
  {
    name: 'Muted Ink',
    hex: '#475569',
    oklch: 'oklch(44.6% 0.037 257.3)',
    bgClass: 'bg-muted-foreground',
  },
  {
    name: 'Mint Surface',
    hex: '#EAF7F2',
    oklch: 'oklch(96.5% 0.015 171.1)',
    bgClass: 'bg-[var(--mint)]',
    borderClass: 'border-[var(--mint-border)]',
  },
  {
    name: 'Mint Ink',
    hex: '#115E48',
    oklch: 'oklch(43.1% 0.080 168.5)',
    bgClass: 'bg-[var(--mint-ink)]',
  },
  {
    name: 'Primary Blue',
    hex: '#1D4ED8',
    oklch: 'oklch(48.8% 0.217 264.4)',
    bgClass: 'bg-primary',
  },
  {
    name: 'Orange Highlight',
    hex: '#C2410C',
    oklch: 'oklch(55.3% 0.174 38.4)',
    bgClass: 'bg-[var(--civic-orange)]',
  },
  {
    name: 'Orange Surface',
    hex: '#FFF7ED',
    oklch: 'oklch(98.0% 0.016 73.7)',
    bgClass: 'bg-[var(--civic-orange-surface)]',
    borderClass: 'border-[var(--civic-orange-border)]',
  },
  {
    name: 'Destructive',
    hex: '#B91C1C',
    oklch: 'oklch(50.5% 0.190 27.5)',
    bgClass: 'bg-destructive',
  },
];

interface SandboxTableRow {
  id: string;
  summary: string;
  language: LanguageCode;
  area: string;
  jurisdiction: string;
  category: IssueCategory;
  status: IssueStatus;
  reports: number;
}

const SANDBOX_ROWS: readonly SandboxTableRow[] = [
  { id: 'DL-001', summary: 'Deep road pothole near Rajiv Chowk Gate 4', language: 'en', area: 'Connaught Place', jurisdiction: 'NDMC', category: 'pothole', status: 'in_progress', reports: 3 },
  { id: 'DL-002', summary: 'लाजपत नगर मार्केट के पीछे कचरे का ढेर जमा है।', language: 'hi', area: 'Lajpat Nagar II', jurisdiction: 'MCD', category: 'garbage', status: 'reported', reports: 5 },
  { id: 'DL-003', summary: 'Sector 7 metro road par DJB pipe line leak ho rahi hai', language: 'hinglish', area: 'Rohini Sector 7', jurisdiction: 'DJB', category: 'water_leakage', status: 'in_progress', reports: 4 },
  { id: 'DL-004', summary: 'LED streetlights off along Dwarka Sector 10 park lane', language: 'en', area: 'Dwarka Sector 10', jurisdiction: 'DDA', category: 'streetlight', status: 'resolved', reports: 2 },
  { id: 'UP-005', summary: 'Stormwater drain overflowing at Noida Sector 62 crossing', language: 'en', area: 'Sector 62, Noida', jurisdiction: 'Noida Authority', category: 'drainage', status: 'needs_review', reports: 4 },
  { id: 'HR-006', summary: 'Cratered patch resurfacing failed on DLF Phase 3 U-turn', language: 'en', area: 'DLF Phase 3', jurisdiction: 'GMDA', category: 'pothole', status: 'reopened', reports: 3 },
  { id: 'DL-007', summary: 'करोल बाग मेन रोड पर नाली जाम होने से जलभराव।', language: 'hi', area: 'Karol Bagh', jurisdiction: 'MCD', category: 'drainage', status: 'needs_review', reports: 6 },
  { id: 'DL-008', summary: 'Saket metro gate 2 ke paas footpath toota hua hai', language: 'hinglish', area: 'Saket', jurisdiction: 'PWD', category: 'pothole', status: 'reported', reports: 2 },
  { id: 'DL-009', summary: 'Water supply valve leaking continuously near Janakpuri C4', language: 'en', area: 'Janakpuri', jurisdiction: 'DJB', category: 'water_leakage', status: 'in_progress', reports: 5 },
  { id: 'DL-010', summary: 'मयूर विहार फेज़ 1 पार्क के पास स्ट्रीट लाइट बंद।', language: 'hi', area: 'Mayur Vihar I', jurisdiction: 'MCD', category: 'streetlight', status: 'resolved', reports: 3 },
  { id: 'UP-011', summary: 'Indirapuram Habitat Centre road par garbage bin overflow', language: 'hinglish', area: 'Indirapuram', jurisdiction: 'Noida Authority', category: 'garbage', status: 'reported', reports: 4 },
  { id: 'HR-012', summary: 'Broken streetlight pole leaning near CyberHub exit', language: 'en', area: 'DLF Phase 2', jurisdiction: 'GMDA', category: 'streetlight', status: 'in_progress', reports: 7 },
  { id: 'DL-013', summary: 'Hauz Khas village lane blocked by uncollected construction debris', language: 'en', area: 'Hauz Khas', jurisdiction: 'MCD', category: 'garbage', status: 'needs_review', reports: 3 },
  { id: 'DL-014', summary: 'विकासपुरी फ्लाईओवर के नीचे सड़क पर बड़ा गड्ढा।', language: 'hi', area: 'Vikaspuri', jurisdiction: 'PWD', category: 'pothole', status: 'reopened', reports: 8 },
  { id: 'DL-015', summary: 'Pitampura TV tower road par barish ka paani jama hai', language: 'hinglish', area: 'Pitampura', jurisdiction: 'PWD', category: 'drainage', status: 'in_progress', reports: 5 },
  { id: 'DL-016', summary: 'Clean drinking water line burst behind Kalkaji Mandir', language: 'en', area: 'Kalkaji', jurisdiction: 'DJB', category: 'water_leakage', status: 'reopened', reports: 6 },
  { id: 'DL-017', summary: 'प्रीत विहार मेट्रो स्टेशन के सामने कूड़ेदान टूटा है।', language: 'hi', area: 'Preet Vihar', jurisdiction: 'MCD', category: 'garbage', status: 'reported', reports: 2 },
  { id: 'UP-018', summary: 'Sector 18 Noida parking exit lights flickering nightly', language: 'en', area: 'Sector 18, Noida', jurisdiction: 'Noida Authority', category: 'streetlight', status: 'in_progress', reports: 4 },
  { id: 'DL-019', summary: 'Vasant Kunj Sector C drain cover missing near school', language: 'en', area: 'Vasant Kunj', jurisdiction: 'DDA', category: 'drainage', status: 'needs_review', reports: 9 },
  { id: 'DL-020', summary: 'मालवीय नगर बस स्टॉप पर पानी की पाइपलाइन फट गई।', language: 'hi', area: 'Malviya Nagar', jurisdiction: 'DJB', category: 'water_leakage', status: 'in_progress', reports: 5 },
  { id: 'HR-021', summary: 'MG Road service lane par deep pothole near metro pillar 44', language: 'hinglish', area: 'MG Road Gurugram', jurisdiction: 'GMDA', category: 'pothole', status: 'resolved', reports: 4 },
  { id: 'DL-022', summary: 'Open garbage dumping beside Chanakyapuri green belt', language: 'en', area: 'Chanakyapuri', jurisdiction: 'NDMC', category: 'garbage', status: 'resolved', reports: 3 },
];

const STATUS_PILL_CLASSES: Record<IssueStatus, string> = {
  resolved: 'border-[var(--mint-border)] bg-[var(--mint)] text-[var(--mint-ink)]',
  in_progress: 'border-primary/20 bg-[var(--status-progress-bg)] text-[var(--status-progress-ink)]',
  needs_review: 'border-amber-200 bg-[var(--status-review-bg)] text-[var(--status-review-ink)]',
  reopened:
    'border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] text-[var(--civic-orange)]',
  reported: 'border-border bg-[var(--status-neutral-bg)] text-[var(--status-neutral-ink)]',
};

export function DesignSystemSandbox() {
  const { t, formatNumber } = useI18n();
  const [modalOpen, setModalOpen] = useState(false);

  useModalScrollLock(modalOpen);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-12 px-4 py-12 md:px-6 lg:px-8 lg:py-16">
      {/* Header */}
      <header className="max-w-3xl space-y-3">
        <span className="inline-flex w-fit items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
          Phase 1 · Design System
        </span>
        <h1 className="font-display text-[36px] leading-[1.2] font-semibold text-foreground">
          {t.designSystem.heading}
        </h1>
        <p className="text-[16px] leading-[1.6] text-muted-foreground">
          {t.designSystem.subheading}
        </p>
      </header>

      <Separator />

      {/* 1. OKLCH Color Swatches */}
      <section aria-labelledby="ds-colors-heading" className="space-y-6">
        <h2
          id="ds-colors-heading"
          className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
        >
          {t.designSystem.colorsHeading}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {COLOR_SWATCHES.map((swatch) => (
            <div key={swatch.name} className="civic-card overflow-hidden p-4">
              <div
                className={cn(
                  'h-16 w-full rounded-xl',
                  swatch.bgClass,
                  swatch.borderClass && `border ${swatch.borderClass}`,
                )}
              />
              <p className="mt-3 text-[14px] leading-[1.5] font-semibold text-foreground">
                {swatch.name}
              </p>
              <p className="tabular-nums text-[14px] leading-[1.5] text-muted-foreground">
                {swatch.hex}
              </p>
              <p className="tabular-nums text-[14px] leading-[1.5] text-muted-foreground">
                {swatch.oklch}
              </p>
            </div>
          ))}
        </div>
      </section>

      <Separator />

      {/* 2. Typography Scale + Devanagari Matra Check Strip */}
      <section aria-labelledby="ds-type-heading" className="space-y-6">
        <h2
          id="ds-type-heading"
          className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
        >
          {t.designSystem.typographyHeading}
        </h2>

        <div className="civic-card divide-y divide-border p-6">
          <div className="flex flex-col gap-1 pb-5 md:flex-row md:items-baseline md:justify-between">
            <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
              Display · 36px · 600 · tabular-nums
            </span>
            <p className="font-display text-[36px] leading-[1.2] font-semibold tabular-nums text-foreground">
              71% Noise Reduced · 21 Reports
            </p>
          </div>
          <div className="flex flex-col gap-1 py-5 md:flex-row md:items-baseline md:justify-between">
            <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
              Heading · 24px · 600
            </span>
            <p className="font-display text-[24px] leading-[1.3] font-semibold text-foreground">
              Evidence-to-Accountability Engine
            </p>
          </div>
          <div className="flex flex-col gap-1 py-5 md:flex-row md:items-baseline md:justify-between">
            <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
              Body · 16px · 400
            </span>
            <p className="max-w-xl text-[16px] leading-[1.6] text-foreground">
              Multiple resident reports converge into one verified, trackable canonical civic issue.
            </p>
          </div>
          <div className="flex flex-col gap-1 pt-5 md:flex-row md:items-baseline md:justify-between">
            <span className="text-[14px] leading-[1.5] font-semibold text-muted-foreground">
              Label · 14px · 600
            </span>
            <p className="text-[14px] leading-[1.5] font-semibold text-foreground">
              Connaught Place · NDMC · 3 linked reports
            </p>
          </div>
        </div>

        {/* Devanagari Matra Clipping Check Strip */}
        <div className="rounded-2xl border border-[var(--mint-border)] bg-[var(--mint)] p-6">
          <div className="space-y-2">
            <h3 className="font-display text-[24px] leading-[1.3] font-semibold text-[var(--mint-ink)]">
              {t.designSystem.matraCheckLabel}
            </h3>
            <p className="text-[16px] leading-[1.6] text-foreground">
              {t.designSystem.matraCheckNote}
            </p>
          </div>

          <div className="mt-5 space-y-4 rounded-xl border border-[var(--mint-border)] bg-card p-5">
            <p
              lang="hi"
              data-testid="matra-check-strip"
              className="font-display text-[36px] leading-[1.5] font-semibold text-foreground"
            >
              कि की कु कू के कै को कौ प्र क्ष ज्ञ
            </p>
            <p lang="hi" className="text-[24px] leading-[1.5] font-semibold text-foreground">
              हर रिपोर्ट एक सत्यापित नागरिक रिकॉर्ड को मजबूत बनाती है।
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <span
                lang="hi"
                className="inline-flex items-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]"
              >
                पुष्टि हो चुकी · समाधान
              </span>
              <span
                lang="hi"
                className="inline-flex items-center rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]"
              >
                उच्च प्राथमिकता · समीक्षा
              </span>
              <Button
                type="button"
                lang="hi"
                className="min-h-12 md:min-h-11 rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                समस्या रिपोर्ट करें
              </Button>
            </div>
          </div>
        </div>
      </section>

      <Separator />

      {/* 3. Official Radix shadcn/ui Primitives */}
      <section aria-labelledby="ds-primitives-heading" className="space-y-6">
        <h2
          id="ds-primitives-heading"
          className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
        >
          {t.designSystem.primitivesHeading}
        </h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
            <CardHeader>
              <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold">
                Buttons, Popover, Tooltip &amp; Toast
              </CardTitle>
              <CardDescription className="text-[16px] leading-[1.6]">
                Primary blue is reserved for high-intent actions only.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <Button className="min-h-12 md:min-h-11 rounded-xl bg-primary px-5 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover">
                  Primary Blue
                </Button>
                <Button
                  variant="outline"
                  className="min-h-12 md:min-h-11 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
                >
                  Outline
                </Button>
                <Button
                  variant="secondary"
                  className="min-h-12 md:min-h-11 rounded-xl bg-[var(--mint)] px-5 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] hover:bg-[var(--mint-border)]/70"
                >
                  Mint Secondary
                </Button>
                <Button
                  variant="destructive"
                  className="min-h-12 md:min-h-11 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold text-destructive-foreground"
                >
                  Destructive
                </Button>
                <Button
                  variant="ghost"
                  className="min-h-12 md:min-h-11 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
                >
                  Ghost
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="min-h-12 md:min-h-11 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
                    >
                      <InfoIcon aria-hidden="true" className="mr-2 size-4" />
                      <span>Open Popover</span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent>
                    <PopoverHeader>
                      <PopoverTitle className="text-[14px] leading-[1.5] font-semibold">
                        Jurisdiction Hint
                      </PopoverTitle>
                    </PopoverHeader>
                    <p className="text-[14px] leading-[1.5] text-muted-foreground">
                      Rajiv Chowk Metro Gate 4 routes to NDMC with PWD fallback escalation.
                    </p>
                  </PopoverContent>
                </Popover>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="outline"
                      className="min-h-12 md:min-h-11 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
                    >
                      Hover / Focus Tooltip
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-[14px] leading-[1.5]">
                      Radix Tooltip portal · Keyboard accessible
                    </p>
                  </TooltipContent>
                </Tooltip>

                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    toast.success('Sonner toast verified — report queued for demo preview.')
                  }
                  className="min-h-12 md:min-h-11 rounded-xl bg-[var(--mint)] px-4 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)] hover:bg-[var(--mint-border)]/70"
                >
                  <BellIcon aria-hidden="true" className="mr-2 size-4" />
                  <span>Trigger Toast</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border border-border bg-card shadow-[var(--shadow-card)]">
            <CardHeader>
              <CardTitle className="font-display text-[24px] leading-[1.3] font-semibold">
                Inputs, Select, Tabs &amp; Skeleton
              </CardTitle>
              <CardDescription className="text-[16px] leading-[1.6]">
                Native `data-lenis-prevent` protects Radix Select portals from smooth-scroll capture.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="ds-sample-input"
                    className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                  >
                    {t.reportLabels.locationPin}
                  </label>
                  <Input
                    id="ds-sample-input"
                    placeholder="Rajiv Chowk Metro Gate 4"
                    className="min-h-12 md:min-h-11 rounded-xl text-[16px] leading-[1.5]"
                  />
                </div>
                <div className="space-y-2">
                  <span className="block text-[14px] leading-[1.5] font-semibold text-foreground">
                    {t.reportLabels.category}
                  </span>
                  <Select defaultValue="pothole">
                    <SelectTrigger className="min-h-12 md:min-h-11 w-full rounded-xl text-[16px] leading-[1.5]">
                      <SelectValue placeholder={t.reportLabels.category} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pothole">{t.categories.pothole}</SelectItem>
                      <SelectItem value="garbage">{t.categories.garbage}</SelectItem>
                      <SelectItem value="water_leakage">{t.categories.water_leakage}</SelectItem>
                      <SelectItem value="streetlight">{t.categories.streetlight}</SelectItem>
                      <SelectItem value="drainage">{t.categories.drainage}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="ds-sample-textarea"
                  className="block text-[14px] leading-[1.5] font-semibold text-foreground"
                >
                  {t.reportLabels.description}
                </label>
                <Textarea
                  id="ds-sample-textarea"
                  lang="hi"
                  placeholder="राजीव चौक गेट 4 के बाहर सड़क पर बहुत बड़ा गड्ढा है।"
                  className="rounded-xl text-[16px] leading-[1.5]"
                />
              </div>

              <Tabs defaultValue="evidence" className="pt-1">
                <TabsList className="h-11 rounded-xl p-1">
                  <TabsTrigger value="evidence" className="rounded-lg px-4 text-[14px] font-semibold">
                    Evidence (3)
                  </TabsTrigger>
                  <TabsTrigger value="loading" className="rounded-lg px-4 text-[14px] font-semibold">
                    Skeleton
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="evidence" className="rounded-xl border border-border bg-background p-4 text-[16px] leading-[1.6] text-muted-foreground">
                  Linked EN, Hindi, and Hinglish submissions share one auditable timeline.
                </TabsContent>
                <TabsContent value="loading" className="space-y-2 rounded-xl border border-border bg-background p-4">
                  <Skeleton className="h-4 w-3/4 rounded-md" />
                  <Skeleton className="h-4 w-1/2 rounded-md" />
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </div>
      </section>

      <Separator />

      {/* 4. Semantic Status & Fallback Pills */}
      <section aria-labelledby="ds-badges-heading" className="space-y-6">
        <h2
          id="ds-badges-heading"
          className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
        >
          {t.designSystem.badgesHeading}
        </h2>
        <div className="civic-card flex flex-wrap items-center gap-3 p-6">
          <span className="inline-flex items-center rounded-full border border-[var(--mint-border)] bg-[var(--mint)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--mint-ink)]">
            Resolved / Verified
          </span>
          <span className="inline-flex items-center rounded-full border border-primary/20 bg-[var(--status-progress-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-progress-ink)]">
            In Progress / Linked
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-[var(--status-review-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-review-ink)]">
            Needs Review / Borderline
          </span>
          <span className="inline-flex items-center rounded-full border border-[var(--civic-orange-border)] bg-[var(--civic-orange-surface)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--civic-orange)]">
            High Urgency / Reopened
          </span>
          <span className="inline-flex items-center rounded-full border border-destructive/25 bg-[var(--status-error-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-destructive">
            Critical / Error
          </span>
          <span className="inline-flex items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-3 py-1 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
            Neutral / Upcoming Phase
          </span>
          <LocalDemoPill isDemoMode={true} />
        </div>
      </section>

      <Separator />

      {/* 5. Ref-Counted Modal Scroll Lock Check */}
      <section aria-labelledby="ds-modal-heading" className="space-y-6">
        <h2
          id="ds-modal-heading"
          className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
        >
          {t.designSystem.modalSectionHeading}
        </h2>
        <div className="civic-card flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-[16px] leading-[1.6] text-muted-foreground">
            {t.designSystem.modalDescription}
          </p>

          <Dialog open={modalOpen} onOpenChange={setModalOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                className="min-h-12 md:min-h-11 shrink-0 rounded-xl bg-primary px-6 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                {t.designSystem.modalOpenButton}
              </Button>
            </DialogTrigger>
            <DialogContent showCloseButton={false} className="rounded-2xl p-6 sm:max-w-lg">
              <DialogHeader className="flex flex-row items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <DialogTitle className="font-display text-[24px] leading-[1.3] font-semibold text-foreground">
                    {t.designSystem.modalTitle}
                  </DialogTitle>
                  <DialogDescription className="text-[16px] leading-[1.6] text-muted-foreground">
                    {t.designSystem.modalDescription}
                  </DialogDescription>
                </div>
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t.designSystem.modalCloseButton}
                    className="min-h-12 min-w-12 md:min-h-9 md:min-w-9 shrink-0 rounded-xl"
                  >
                    <XIcon aria-hidden="true" className="size-5" />
                  </Button>
                </DialogClose>
              </DialogHeader>

              <div
                data-lenis-prevent
                className="max-h-[260px] space-y-3 overflow-y-auto rounded-xl border border-border bg-background p-4"
              >
                {SANDBOX_ROWS.slice(0, 12).map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-border bg-card p-3"
                  >
                    <p className="tabular-nums text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                      {row.id} · {row.area} · {row.jurisdiction}
                    </p>
                    <p
                      lang={row.language === 'hi' ? 'hi' : undefined}
                      className="mt-1 text-[16px] leading-[1.5] text-foreground"
                    >
                      {row.summary}
                    </p>
                  </div>
                ))}
              </div>

              <DialogFooter className="mx-0 mb-0 rounded-none border-t border-border bg-transparent px-0 pt-4 pb-0">
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-12 md:min-h-11 rounded-xl px-5 text-[14px] leading-[1.5] font-semibold"
                  >
                    {t.designSystem.modalCloseButton}
                  </Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </section>

      <Separator />

      {/* 6. Bounded Native-Scroll Table (22 rows, data-lenis-prevent) */}
      <section aria-labelledby="ds-table-heading" className="space-y-6">
        <div className="space-y-1">
          <h2
            id="ds-table-heading"
            className="font-display text-[24px] leading-[1.3] font-semibold text-foreground"
          >
            {t.designSystem.scrollableTableHeading}
          </h2>
          <p className="text-[16px] leading-[1.6] text-muted-foreground">
            {t.designSystem.scrollableTableLabel}
          </p>
        </div>

        <div
          data-lenis-prevent
          tabIndex={0}
          role="region"
          aria-label={t.designSystem.scrollableTableLabel}
          className="max-h-[320px] overflow-auto rounded-2xl border border-border bg-card shadow-[var(--shadow-card)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 [&_[data-slot=table-container]]:overflow-visible"
        >
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
              <TableRow className="hover:bg-card">
                <TableHead className="px-4 py-3 text-[14px] leading-[1.5] font-semibold">
                  ID
                </TableHead>
                <TableHead className="px-4 py-3 text-[14px] leading-[1.5] font-semibold">
                  Issue Summary
                </TableHead>
                <TableHead className="px-4 py-3 text-[14px] leading-[1.5] font-semibold">
                  Area · Body
                </TableHead>
                <TableHead className="px-4 py-3 text-[14px] leading-[1.5] font-semibold">
                  {t.reportLabels.category}
                </TableHead>
                <TableHead className="px-4 py-3 text-[14px] leading-[1.5] font-semibold">
                  Status
                </TableHead>
                <TableHead className="px-4 py-3 text-right text-[14px] leading-[1.5] font-semibold">
                  {t.samples.evidenceLabel}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SANDBOX_ROWS.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="px-4 py-3 tabular-nums text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {row.id}
                  </TableCell>
                  <TableCell
                    lang={row.language === 'hi' ? 'hi' : undefined}
                    className="max-w-xs whitespace-normal px-4 py-3 text-[16px] leading-[1.5] text-foreground"
                  >
                    {row.summary}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-[14px] leading-[1.5] font-semibold text-muted-foreground">
                    {row.area} · {row.jurisdiction}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full border border-border bg-[var(--status-neutral-bg)] px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold text-[var(--status-neutral-ink)]">
                      {t.categories[row.category]}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[14px] leading-[1.5] font-semibold',
                        STATUS_PILL_CLASSES[row.status],
                      )}
                    >
                      {t.statuses[row.status]}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right tabular-nums text-[16px] leading-[1.5] text-foreground">
                    {formatNumber(row.reports)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
