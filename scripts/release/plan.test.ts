import { describe, expect, it } from 'vitest';
import { planRelease } from './plan.mjs';

const rules = {schema:1,mode:'observe',rules:[
  {id:'browser',patterns:['^src/(app|components)/'],checks:['verify']},
  {id:'publication-auth',patterns:['^src/app/api/rules/knowledge/'],checks:['verify:integration','verify:integration:calibrate']},
  {id:'source-pdf',patterns:['^src/components/RuleImageViewer'],checks:['verify:pdf']},
  {id:'data-transform',patterns:['^src/lib/picks\\.ts$'],checks:['verify:properties','verify:differential']},
]};
describe('release check selection', () => {
  it('keeps ordinary UI changes separate from backend and model-quality checks', () => {
    expect(planRelease(['src/components/GameCard.tsx'], rules)).toMatchObject({integration:false,pdf:false,quality:false,review:false});
  });
  it('requires the real integration and its calibration for publication changes', () => {
    expect(planRelease(['src/app/api/rules/knowledge/session/route.ts'], rules)).toMatchObject({integration:true,integrationCalibration:true});
  });
  it('selects PDF, differential, knowledge and verification review when applicable', () => {
    expect(planRelease(['src/components/RuleImageViewer.tsx','src/lib/picks.ts','src/app/api/rules/query/route.ts','scripts/release/plan.mjs'], rules)).toMatchObject({pdf:true,properties:true,differential:true,quality:true,review:true,calibration:true});
  });
  it('rejects malformed or non-observe base rules', () => {
    expect(() => planRelease(['x'], {...rules,mode:'enforce'})).toThrow();
    expect(() => planRelease(null as unknown as string[], rules)).toThrow();
  });
});
