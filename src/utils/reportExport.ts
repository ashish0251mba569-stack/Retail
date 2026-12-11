import type { DatasetProfile, GeminiAdvisorResponse } from '../types/analytics';

export function buildMarkdownReport(
  profile: DatasetProfile,
  analysis: GeminiAdvisorResponse,
  modelUsed: string
): string {
  const lines: string[] = [];

  lines.push(`# StrataML Analytics Advisory Report`);
  lines.push(``);
  lines.push(`- **Dataset:** ${profile.fileName}${profile.sheetName ? ` (Sheet: ${profile.sheetName})` : ''}`);
  lines.push(`- **Format & Dimensions:** ${profile.fileFormat} | ${profile.rowCount.toLocaleString()} rows × ${profile.columnCount} columns`);
  lines.push(`- **Completeness:** ${profile.completenessPct}% (${profile.missingCells.toLocaleString()} missing cells)`);
  lines.push(`- **Inferred Domain:** ${analysis.datasetOverview.inferredDomain}`);
  lines.push(`- **Readiness:** ${analysis.datasetOverview.readinessAssessment}`);
  lines.push(`- **Model:** ${modelUsed}`);
  lines.push(``);
  lines.push(`## 1. Structural Summary`);
  lines.push(analysis.datasetOverview.structuralSummary);
  lines.push(``);
  lines.push(`## 2. Column Schema & Profiling`);
  lines.push(`| Column | Inferred Type | Missing % | Unique | Sample Values |`);
  lines.push(`| --- | --- | ---: | ---: | --- |`);
  for (const col of profile.columns) {
    lines.push(
      `| ${col.name} | ${col.semanticType} | ${col.missingPct}% | ${col.uniqueCount} | ${col.sampleValues.slice(0, 3).join(', ')} |`
    );
  }
  lines.push(``);
  lines.push(`## 3. Data Quality & Preprocessing Plan`);
  for (const issue of analysis.dataQualityAndPreprocessing.criticalIssues) {
    lines.push(`- **[${issue.severity}] ${issue.issueTitle}** (${issue.affectedColumns.join(', ')}): ${issue.technicalImpact} *Fix:* ${issue.remediationStep}`);
  }
  lines.push(``);
  lines.push(`### Recommended Preprocessing Pipeline`);
  for (const step of analysis.dataQualityAndPreprocessing.preprocessingPipeline) {
    lines.push(`${step.stepOrder}. **${step.stageName}** (${step.targetColumns.join(', ')}) — *${step.technique}*: ${step.rationale}`);
  }
  lines.push(``);
  lines.push(`## 4. Analytical Objectives & Best-Suited Algorithms`);
  for (const obj of analysis.analyticalObjectives) {
    lines.push(`### ${obj.title} (${obj.problemType})`);
    lines.push(`- **Target Variable:** ${obj.targetVariable}`);
    lines.push(`- **Best-Suited Algorithm:** **${obj.bestSuitedAlgorithm}**`);
    lines.push(`- **Selection Justification:** ${obj.bestAlgorithmJustification}`);
    lines.push(`- **Relevant Input Variables:** ${obj.relevantInputVariables.map((v) => `${v.columnName} (${v.role})`).join(', ')}`);
    if (obj.excludedVariables.length > 0) {
      lines.push(`- **Excluded Variables:** ${obj.excludedVariables.map((v) => `${v.columnName}: ${v.reason}`).join('; ')}`);
    }
    lines.push(``);
  }
  lines.push(`## 5. Ranked Machine Learning Algorithms`);
  for (const alg of analysis.rankedAlgorithms) {
    lines.push(`### #${alg.rank} ${alg.algorithmName} — ${alg.suitabilityLabel}`);
    lines.push(`- **Family:** ${alg.family} | **Objective:** ${alg.mappedObjective}`);
    lines.push(`- **Fit Rationale:** ${alg.whyItFitsDataset}`);
    lines.push(`- **Configuration Notes:** ${alg.keyHyperparametersOrConfig.join('; ')}`);
    lines.push(`- **Trade-offs & Caveats:** ${alg.tradeoffsAndCaveats}`);
    lines.push(``);
  }
  lines.push(`## 6. Statistical & Analytical Techniques`);
  for (const tech of analysis.statisticalAndAnalyticalTechniques) {
    lines.push(`- **${tech.techniqueName}** (${tech.category}) on *${tech.applicableColumns.join(', ')}*: ${tech.purposeAndInsight}`);
  }
  lines.push(``);
  lines.push(`## 7. Business Applications, Expected Outcomes & Limitations`);
  lines.push(`### Business Applications`);
  for (const app of analysis.businessImpactAndLimitations.businessApplications) {
    lines.push(`- **${app.useCaseTitle}** (${app.departmentOrStakeholder}): Supports *${app.decisionSupported}*. Action: ${app.implementationAction}`);
  }
  lines.push(``);
  lines.push(`### Expected Outcomes`);
  for (const out of analysis.businessImpactAndLimitations.expectedOutcomes) {
    lines.push(`- **${out.outcomeMetric}** (${out.baselineOrMechanism}): ${out.realisticExpectation}`);
  }
  lines.push(``);
  lines.push(`### Methodological Limitations & Risks`);
  for (const lim of analysis.businessImpactAndLimitations.limitationsAndRisks) {
    lines.push(`- **${lim.limitationTitle}** (${lim.category}): ${lim.description} *Mitigation:* ${lim.mitigation}`);
  }

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
