export interface SampleDatasetDefinition {
  id: string;
  fileName: string;
  title: string;
  domain: string;
  summary: string;
  rowLabel: string;
  csvContent: string;
}

function buildSaasChurnCsv(): string {
  const headers = [
    'Customer_ID',
    'Signup_Date',
    'Plan_Tier',
    'Industry',
    'Seats_Licensed',
    'Monthly_Spend',
    'Avg_Weekly_Active_Users',
    'Support_Tickets_30d',
    'NPS_Score',
    'Contract_Months',
    'Auto_Renew',
    'Churned',
  ];

  const tiers = ['Starter', 'Growth', 'Enterprise', 'enterprise', 'Growth', 'Starter'];
  const industries = ['FinTech', 'Healthcare', 'Retail', 'Logistics', 'EdTech', 'SaaS'];
  const rows: string[][] = [headers];

  for (let i = 1; i <= 64; i++) {
    const id = `CUST-${String(1000 + i)}`;
    const month = String(((i * 2) % 12) + 1).padStart(2, '0');
    const day = String(((i * 5) % 28) + 1).padStart(2, '0');
    const year = i % 3 === 0 ? '2024' : '2025';
    const signup = `${year}-${month}-${day}`;

    const tier = tiers[i % tiers.length];
    const industry = industries[(i * 3) % industries.length];
    const isEnterprise = tier.toLowerCase() === 'enterprise';
    const isGrowth = tier === 'Growth';

    const seats = isEnterprise ? 45 + (i % 6) * 18 : isGrowth ? 12 + (i % 5) * 4 : 3 + (i % 4) * 2;
    const pricePerSeat = isEnterprise ? 38 : isGrowth ? 26 : 19;
    const rawSpend = seats * pricePerSeat + (i % 5) * 15;
    const spend = i % 9 === 0 ? `$${rawSpend.toLocaleString('en-US')}` : String(rawSpend);

    const isChurned = (i % 5 === 0 || (i % 7 === 0 && !isEnterprise)) ? 'Yes' : 'No';
    const activeUsers =
      i % 8 === 0
        ? ''
        : String(
            isChurned === 'Yes'
              ? Math.max(1, Math.round(seats * 0.25))
              : Math.min(seats, Math.round(seats * (0.62 + (i % 4) * 0.08)))
          );
    const tickets = isChurned === 'Yes' ? String(4 + (i % 6)) : String(i % 3);
    const nps =
      i % 6 === 0
        ? 'N/A'
        : String(isChurned === 'Yes' ? 2 + (i % 4) : 7 + (i % 4));
    const contract = isEnterprise ? '24' : isGrowth ? '12' : '1';
    const autoRenew = isChurned === 'Yes' && i % 2 === 0 ? 'No' : 'Yes';

    rows.push([
      id,
      signup,
      tier,
      industry,
      String(seats),
      spend,
      activeUsers,
      tickets,
      nps,
      contract,
      autoRenew,
      isChurned,
    ]);
  }
  // Add one intentional duplicate row for quality detection showcase
  rows.push([...rows[4]]);
  return rows.map((r) => r.map((v) => (v.includes(',') ? `"${v}"` : v)).join(',')).join('\n');
}

function buildRetailDemandCsv(): string {
  const headers = [
    'Record_Date',
    'Store_Region',
    'Product_Category',
    'Units_Sold',
    'Unit_Price_USD',
    'Promo_Active',
    'Holiday_Week',
    'Competitor_Discount_Pct',
    'Avg_Temp_C',
    'Stockout_Occurred',
    'Daily_Revenue_USD',
  ];

  const regions = ['Northeast', 'Midwest', 'West Coast', 'South'];
  const categories = ['Beverages', 'Fresh Produce', 'Snacks', 'Household'];
  const rows: string[][] = [headers];
  const baseDate = new Date('2025-10-01T00:00:00Z');

  for (let i = 0; i < 60; i++) {
    const d = new Date(baseDate.getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().slice(0, 10);
    const region = regions[i % regions.length];
    const category = categories[(i + Math.floor(i / 4)) % categories.length];
    const promo = i % 5 === 0 || i % 11 === 0 ? '1' : '0';
    const holiday = i >= 24 && i <= 30 ? '1' : '0';
    const unitPrice = category === 'Household' ? 14.5 : category === 'Beverages' ? 4.2 : 6.8;
    const baseUnits = category === 'Beverages' ? 210 : category === 'Snacks' ? 165 : 120;
    const spike = i === 27 ? 680 : 0; // intentional promo/holiday outlier
    const units = baseUnits + (promo === '1' ? 85 : 0) + (holiday === '1' ? 110 : 0) + (i % 9) * 11 + spike;
    const compDiscount = i % 7 === 0 ? '' : String((i % 4) * 5);
    const temp = (18.5 - i * 0.14 + (i % 5) * 0.9).toFixed(1);
    const stockout = units > 380 ? 'True' : 'False';
    const revenue = (units * unitPrice * (promo === '1' ? 0.85 : 1)).toFixed(2);

    rows.push([
      dateStr,
      region,
      category,
      String(units),
      String(unitPrice),
      promo,
      holiday,
      compDiscount,
      temp,
      stockout,
      revenue,
    ]);
  }
  return rows.map((r) => r.join(',')).join('\n');
}

function buildTurbineTelemetryCsv(): string {
  const headers = [
    'Reading_ID',
    'Timestamp',
    'Turbine_Zone',
    'Vibration_RMS_mm_s',
    'Bearing_Temp_C',
    'Oil_Pressure_bar',
    'Rotor_RPM',
    'Power_Output_MW',
    'Calibration_Mode',
    'Acoustic_dB',
  ];

  const zones = ['Zone-A', 'Zone-B', 'Zone-C'];
  const rows: string[][] = [headers];
  const start = new Date('2026-01-15T08:00:00Z');

  for (let i = 0; i < 56; i++) {
    const ts = new Date(start.getTime() + i * 15 * 60 * 1000).toISOString().slice(0, 16).replace('T', ' ');
    const isAnomaly = i === 18 || i === 37 || i === 49;
    const zone = zones[i % zones.length];
    const vibration = isAnomaly
      ? (8.4 + (i % 3) * 1.9).toFixed(2)
      : (1.45 + (i % 7) * 0.18).toFixed(2);
    const bearingTemp = isAnomaly
      ? (96.5 + (i % 4) * 3.2).toFixed(1)
      : (61.2 + (i % 8) * 1.3).toFixed(1);
    const oilPressure = i % 11 === 0 ? '' : (isAnomaly ? '2.15' : (4.35 + (i % 5) * 0.08).toFixed(2));
    const rpm = String(isAnomaly ? 1640 : 1495 + (i % 6) * 5);
    const power = (18.2 + (i % 6) * 0.45 - (isAnomaly ? 4.8 : 0)).toFixed(2);
    const acoustic = (71.5 + (isAnomaly ? 18.4 : (i % 5) * 0.8)).toFixed(1);

    rows.push([
      `TEL-${5001 + i}`,
      ts,
      zone,
      vibration,
      bearingTemp,
      oilPressure,
      rpm,
      power,
      'Auto-Standard',
      acoustic,
    ]);
  }
  return rows.map((r) => r.join(',')).join('\n');
}

export const SAMPLE_DATASETS: SampleDatasetDefinition[] = [
  {
    id: 'saas-churn',
    fileName: 'saas_subscription_churn.csv',
    title: 'SaaS Customer Churn & Usage',
    domain: 'B2B Subscription Retention',
    summary: 'Mixed numeric, categorical, currency strings, missing NPS/usage values, and imbalanced churn labels.',
    rowLabel: '65 rows · 12 columns',
    csvContent: buildSaasChurnCsv(),
  },
  {
    id: 'retail-demand',
    fileName: 'retail_daily_demand.csv',
    title: 'Retail Store Daily Demand',
    domain: 'Supply Chain & Forecasting',
    summary: 'Daily time-series sales with promotions, holiday spikes, competitor discounts, and stockout events.',
    rowLabel: '60 rows · 11 columns',
    csvContent: buildRetailDemandCsv(),
  },
  {
    id: 'turbine-telemetry',
    fileName: 'turbine_sensor_telemetry.csv',
    title: 'Industrial Turbine Telemetry',
    domain: 'Predictive Maintenance',
    summary: 'Unlabeled sensor streams with extreme vibration/thermal spikes, missing pressure readings, and constant metadata.',
    rowLabel: '56 rows · 10 columns',
    csvContent: buildTurbineTelemetryCsv(),
  },
];
