export interface AmortizationYearRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  closingBalance: number;
}

export interface EmiResult {
  monthlyEmi: number;
  totalPayment: number;
  totalInterest: number;
  yearlySchedule: AmortizationYearRow[];
}

export function calculateEMI(
  principal: number,
  annualRatePct: number,
  tenureYears: number
): EmiResult {
  const P = Math.max(0, principal);
  const n = Math.max(1, Math.round(tenureYears * 12));
  const r = Math.max(0, annualRatePct) / 12 / 100;

  if (P === 0) {
    return { monthlyEmi: 0, totalPayment: 0, totalInterest: 0, yearlySchedule: [] };
  }

  const emi =
    r === 0
      ? P / n
      : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);

  let balance = P;
  const yearlySchedule: AmortizationYearRow[] = [];
  let yearPrincipal = 0;
  let yearInterest = 0;

  for (let m = 1; m <= n; m++) {
    const interest = balance * r;
    const principalComp = Math.min(balance, emi - interest);
    balance = Math.max(0, balance - principalComp);
    yearPrincipal += principalComp;
    yearInterest += interest;

    if (m % 12 === 0 || m === n) {
      yearlySchedule.push({
        year: Math.ceil(m / 12),
        principalPaid: Math.round(yearPrincipal),
        interestPaid: Math.round(yearInterest),
        closingBalance: Math.round(balance),
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }

  const totalPayment = emi * n;
  const totalInterest = totalPayment - P;

  return {
    monthlyEmi: Math.round(emi),
    totalPayment: Math.round(totalPayment),
    totalInterest: Math.round(totalInterest),
    yearlySchedule,
  };
}

export interface LoanEligibilityResult {
  maxEmi: number;
  maxLoanAmount: number;
  maxPropertyPrice: number;
}

export function calculateLoanEligibility(params: {
  monthlyIncome: number;
  existingEmis: number;
  annualRatePct: number;
  tenureYears: number;
  foirPct?: number;
  ltvPct?: number;
}): LoanEligibilityResult {
  const {
    monthlyIncome,
    existingEmis,
    annualRatePct,
    tenureYears,
    foirPct = 50,
    ltvPct = 80,
  } = params;

  const maxEmi = Math.max(
    0,
    (monthlyIncome * foirPct) / 100 - Math.max(0, existingEmis)
  );
  const n = Math.max(1, Math.round(tenureYears * 12));
  const r = Math.max(0, annualRatePct) / 12 / 100;

  let maxLoan = 0;
  if (maxEmi > 0) {
    maxLoan =
      r === 0
        ? maxEmi * n
        : (maxEmi * (Math.pow(1 + r, n) - 1)) / (r * Math.pow(1 + r, n));
  }

  const maxPropertyPrice = ltvPct > 0 ? (maxLoan * 100) / ltvPct : maxLoan;

  return {
    maxEmi: Math.round(maxEmi),
    maxLoanAmount: Math.round(maxLoan),
    maxPropertyPrice: Math.round(maxPropertyPrice),
  };
}

export interface StampDutyResult {
  stampDuty: number;
  registrationFee: number;
  gst: number;
  totalTaxes: number;
  allInPrice: number;
}

export function calculateStampDutyGst(params: {
  agreementValue: number;
  stampDutyPct?: number;
  registrationPct?: number;
  registrationCap?: number;
  gstPct?: number;
}): StampDutyResult {
  const val = Math.max(0, params.agreementValue);
  const stampDutyPct = params.stampDutyPct ?? 6;
  const registrationPct = params.registrationPct ?? 1;
  const registrationCap = params.registrationCap ?? 30000;
  const gstPct = params.gstPct ?? 5;

  const stampDuty = Math.round((val * stampDutyPct) / 100);
  const rawReg = Math.round((val * registrationPct) / 100);
  const registrationFee =
    registrationCap > 0 ? Math.min(rawReg, registrationCap) : rawReg;
  const gst = Math.round((val * gstPct) / 100);
  const totalTaxes = stampDuty + registrationFee + gst;

  return {
    stampDuty,
    registrationFee,
    gst,
    totalTaxes,
    allInPrice: Math.round(val + totalTaxes),
  };
}

export interface CostSheetResult {
  basePrice: number;
  floorRiseTotal: number;
  parkingTotal: number;
  plcAmount: number;
  agreementValue: number;
  gst: number;
  stampDuty: number;
  registrationFee: number;
  finalPrice: number;
}

export function calculateCostSheet(params: {
  carpetArea: number;
  ratePerSqft: number;
  floorNo: number;
  floorRisePerSqft: number;
  parkingCount: number;
  parkingRate: number;
  plcAmount: number;
  gstPct: number;
  stampDutyPct: number;
  registrationCap?: number;
}): CostSheetResult {
  const area = Math.max(0, params.carpetArea);
  const basePrice = Math.round(area * Math.max(0, params.ratePerSqft));
  const chargeableFloors = Math.max(0, params.floorNo - 1);
  const floorRiseTotal = Math.round(
    area * chargeableFloors * Math.max(0, params.floorRisePerSqft)
  );
  const parkingTotal = Math.round(
    Math.max(0, params.parkingCount) * Math.max(0, params.parkingRate)
  );
  const plcAmount = Math.round(Math.max(0, params.plcAmount));

  const agreementValue = basePrice + floorRiseTotal + parkingTotal + plcAmount;
  const tax = calculateStampDutyGst({
    agreementValue,
    gstPct: params.gstPct,
    stampDutyPct: params.stampDutyPct,
    registrationCap: params.registrationCap ?? 30000,
  });

  return {
    basePrice,
    floorRiseTotal,
    parkingTotal,
    plcAmount,
    agreementValue,
    gst: tax.gst,
    stampDuty: tax.stampDuty,
    registrationFee: tax.registrationFee,
    finalPrice: tax.allInPrice,
  };
}

export interface AreaConversionResult {
  carpetSqft: number;
  builtupSqft: number;
  superBuiltupSqft: number;
  carpetSqm: number;
  builtupSqm: number;
  superBuiltupSqm: number;
}

const SQFT_PER_SQM = 10.7639104;

export function convertArea(params: {
  value: number;
  basis: "carpet" | "builtup" | "super_builtup";
  unit: "sqft" | "sqm";
  loadingPct?: number;
}): AreaConversionResult {
  const rawSqft =
    params.unit === "sqm" ? params.value * SQFT_PER_SQM : params.value;
  const loading = Math.max(0, params.loadingPct ?? 30) / 100;
  const builtupFactor = 1 + loading * 0.5;
  const superFactor = 1 + loading;

  let carpetSqft = rawSqft;
  if (params.basis === "builtup") {
    carpetSqft = rawSqft / builtupFactor;
  } else if (params.basis === "super_builtup") {
    carpetSqft = rawSqft / superFactor;
  }

  const builtupSqft = carpetSqft * builtupFactor;
  const superBuiltupSqft = carpetSqft * superFactor;

  const round2 = (v: number) => Math.round(v * 100) / 100;

  return {
    carpetSqft: round2(carpetSqft),
    builtupSqft: round2(builtupSqft),
    superBuiltupSqft: round2(superBuiltupSqft),
    carpetSqm: round2(carpetSqft / SQFT_PER_SQM),
    builtupSqm: round2(builtupSqft / SQFT_PER_SQM),
    superBuiltupSqm: round2(superBuiltupSqft / SQFT_PER_SQM),
  };
}

export interface RentVsBuyPoint {
  year: number;
  propertyValue: number;
  buyNetWorth: number;
  rentNetWorth: number;
  cumulativeRent: number;
}

export function calculateRentVsBuy(params: {
  propertyPrice: number;
  downPaymentPct: number;
  loanRatePct: number;
  tenureYears: number;
  monthlyRent: number;
  rentEscalationPct: number;
  appreciationPct: number;
  investmentReturnPct?: number;
}): {
  series: RentVsBuyPoint[];
  year5: RentVsBuyPoint | null;
  year10: RentVsBuyPoint | null;
  annualRentalYieldPct: number;
} {
  const price = Math.max(0, params.propertyPrice);
  const downPayment = (price * params.downPaymentPct) / 100;
  const loanPrincipal = Math.max(0, price - downPayment);
  const emiInfo = calculateEMI(
    loanPrincipal,
    params.loanRatePct,
    params.tenureYears
  );

  const investRate = (params.investmentReturnPct ?? 10) / 100;
  const rMonth = params.loanRatePct / 12 / 100;

  let loanBalance = loanPrincipal;
  let rentCorpus = downPayment; // Renter invests down payment + monthly EMI-rent diff
  let curMonthlyRent = Math.max(0, params.monthlyRent);
  let cumulativeRent = 0;

  const series: RentVsBuyPoint[] = [];

  for (let yr = 1; yr <= 10; yr++) {
    for (let m = 1; m <= 12; m++) {
      const monthIdx = (yr - 1) * 12 + m;
      if (monthIdx <= params.tenureYears * 12 && loanBalance > 0) {
        const interest = loanBalance * rMonth;
        const principalPaid = Math.min(
          loanBalance,
          emiInfo.monthlyEmi - interest
        );
        loanBalance = Math.max(0, loanBalance - principalPaid);
      }

      const monthlyDiff =
        (monthIdx <= params.tenureYears * 12 ? emiInfo.monthlyEmi : 0) -
        curMonthlyRent;
      rentCorpus = Math.max(
        0,
        rentCorpus * (1 + investRate / 12) + monthlyDiff
      );
      cumulativeRent += curMonthlyRent;
    }

    const propertyValue = Math.round(
      price * Math.pow(1 + params.appreciationPct / 100, yr)
    );
    const buyNetWorth = Math.round(propertyValue - loanBalance);

    series.push({
      year: yr,
      propertyValue,
      buyNetWorth,
      rentNetWorth: Math.round(rentCorpus),
      cumulativeRent: Math.round(cumulativeRent),
    });

    curMonthlyRent = curMonthlyRent * (1 + params.rentEscalationPct / 100);
  }

  const annualRentalYieldPct =
    price > 0 ? Number((((params.monthlyRent * 12) / price) * 100).toFixed(2)) : 0;

  return {
    series,
    year5: series[4] ?? null,
    year10: series[9] ?? null,
    annualRentalYieldPct,
  };
}

export interface PrepaymentResult {
  baseEmi: number;
  baseTotalInterest: number;
  newTotalInterest: number;
  interestSaved: number;
  originalMonths: number;
  newMonths: number;
  monthsReduced: number;
}

export function calculatePrepayment(params: {
  principal: number;
  annualRatePct: number;
  tenureYears: number;
  extraMonthly?: number;
  lumpSum?: number;
}): PrepaymentResult {
  const base = calculateEMI(
    params.principal,
    params.annualRatePct,
    params.tenureYears
  );
  const originalMonths = Math.max(1, Math.round(params.tenureYears * 12));
  const r = Math.max(0, params.annualRatePct) / 12 / 100;
  const extraMonthly = Math.max(0, params.extraMonthly ?? 0);
  const lumpSum = Math.max(0, params.lumpSum ?? 0);

  let balance = Math.max(0, params.principal - lumpSum);
  let newTotalInterest = 0;
  let newMonths = 0;

  while (balance > 0.5 && newMonths < originalMonths) {
    newMonths++;
    const interest = balance * r;
    const totalPay = base.monthlyEmi + extraMonthly;
    const principalPaid = Math.min(balance, Math.max(0, totalPay - interest));
    if (principalPaid <= 0 && r > 0) break;
    newTotalInterest += interest;
    balance = Math.max(0, balance - principalPaid);
  }

  return {
    baseEmi: base.monthlyEmi,
    baseTotalInterest: base.totalInterest,
    newTotalInterest: Math.round(newTotalInterest),
    interestSaved: Math.max(0, Math.round(base.totalInterest - newTotalInterest)),
    originalMonths,
    newMonths,
    monthsReduced: Math.max(0, originalMonths - newMonths),
  };
}
