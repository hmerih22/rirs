import { Injectable, Logger } from '@nestjs/common';
import { Messages } from '../common/messages';
import { parseCents } from '../common/money';
import { fieldErrors } from '../common/validation';
import { PrismaService } from '../prisma/prisma.service';
import type { UpdateSettingsResultDto } from './dto/update-settings-result.dto';
import {
  settingChanges,
  settingKey,
  SettingValues,
  settingValuesFromRows,
  validateSettingValues,
} from './setting-values';

// pravila izposoje in rezervacij iz tabele setting, zneski v centih
export interface Settings {
  loanPeriodDays: number;
  finePerDayCents: number;
  maxActiveLoans: number;
  fineLimitCents: number;
  maxActiveReservations: number;
  pickupDays: number;
  extensionDays: number;
  maxExtensions: number;
}

interface Rule {
  key: string;
  parse: (value: string) => number | null;
  expected: string;
}

// US-15 AC2: pozitivna cela števila, zneska >= 0
const positiveInteger = {
  parse: (value: string) => {
    const n = /^\d+$/.test(value) ? Number(value) : NaN;
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  },
  expected: 'pozitivno celo število',
};

function integerInRange(min: number, max: number) {
  return {
    parse: (value: string) => {
      const n = /^\d+$/.test(value) ? Number(value) : NaN;
      return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
    },
    expected: `celo število od ${min} do ${max}`,
  };
}

const amount = {
  parse: parseCents,
  expected: 'znesek ≥ 0 z največ dvema decimalkama, npr. 0.10',
};

const RULES: Record<keyof Settings, Rule> = {
  loanPeriodDays: { key: 'loan_period_days', ...positiveInteger },
  finePerDayCents: { key: 'fine_per_day', ...amount },
  maxActiveLoans: { key: 'max_active_loans', ...positiveInteger },
  fineLimitCents: { key: 'fine_limit', ...amount },
  maxActiveReservations: { key: 'max_active_reservations', ...positiveInteger },
  pickupDays: { key: 'pickup_days', ...positiveInteger },
  extensionDays: { key: 'extension_days', ...positiveInteger },
  // omejitev baze loan_extension_count_range dovoli največ 2 podaljšanji,
  // zato višje vrednosti ne sprejmemo (znana omejitev v specifikaciji 001)
  maxExtensions: { key: 'max_extensions', ...integerInRange(1, 2) },
};

function parseSettings(rows: { key: string; value: string }[]): Settings {
  const values = new Map(rows.map((row) => [row.key, row.value]));
  const settings: Partial<Settings> = {};
  const problems: string[] = [];
  let missing = false;

  for (const name of Object.keys(RULES) as (keyof Settings)[]) {
    const rule = RULES[name];
    const value = values.get(rule.key);
    if (value === undefined) {
      problems.push(`${rule.key} manjka`);
      missing = true;
      continue;
    }
    const parsed = rule.parse(value);
    if (parsed === null) {
      problems.push(`${rule.key} = »${value}« ni ${rule.expected}`);
    } else {
      settings[name] = parsed;
    }
  }

  if (problems.length > 0) {
    // seed zapiše samo manjkajoče ključe, obstoječih vrednosti ne prepiše
    const hint = missing
      ? ' Manjkajoče privzete vrednosti zapiše seed (npm run db:seed).'
      : '';
    throw new Error(
      `Nastavitve pravil v tabeli setting niso veljavne: ${problems.join('; ')}.${hint}`,
    );
  }
  return settings as Settings;
}

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);
  private cached: Settings | null = null;

  constructor(private readonly prisma: PrismaService) {}

  // dokler vrednosti niso veljavne, jih vsak klic prebere znova
  async get(): Promise<Settings> {
    return this.cached ?? this.reload();
  }

  // po vsaki spremembi tabele setting
  async reload(): Promise<Settings> {
    this.cached = parseSettings(await this.prisma.setting.findMany());
    return this.cached;
  }

  // US-15: vrednosti za stran Pravila, kot so shranjene
  async values(): Promise<SettingValues> {
    return settingValuesFromRows(await this.prisma.setting.findMany());
  }

  // US-15: vse vrednosti ali nobena (AC2), samo spremenjene v eni transakciji,
  // nato osvežen predpomnilnik, da nova pravila veljajo takoj (AC6)
  async update(input: SettingValues): Promise<UpdateSettingsResultDto> {
    const result = validateSettingValues(input);
    if ('errors' in result) throw fieldErrors(result.errors);
    const { values } = result;

    const changes = await this.prisma.$transaction(async (tx) => {
      const previous = settingValuesFromRows(await tx.setting.findMany());
      const changed = settingChanges(previous, values);
      for (const { field, current } of changed) {
        const key = settingKey(field);
        await tx.setting.upsert({
          where: { key },
          create: { key, value: current },
          update: { value: current },
        });
      }
      return changed;
    });

    await this.reload();
    return {
      message:
        changes.length > 0
          ? Messages.settings.saved
          : Messages.settings.unchanged,
      values,
      changes,
    };
  }

  // ob zagonu samo izpiše napako, ker seed pravila zapiše šele po prvem zagonu
  async check(): Promise<void> {
    try {
      await this.reload();
    } catch (error) {
      this.logger.error(error instanceof Error ? error.message : error);
    }
  }
}
