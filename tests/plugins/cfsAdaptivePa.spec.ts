import { describe, expect, it } from 'vitest'
import {
    cfsAdaptivePaCalibrationBlock,
    cfsAdaptivePaFlows,
    cfsPaCurveError,
    cfsPaCurveParam,
    cfsPaCurveText,
} from '@/plugins/cfsFilamentSettings'

// Fixtures follow the kalico-k2pro box status (adaptive_pa / pa_curve, _BOX_PA_CALIBRATE).
const curve = { advance: 0.36, flow_exponent: 0.76, min_flow: 10 }
const filament = { id: '90002', system: false, adaptive_pa: true }
const loaded = { index: 0, present: true, loaded: true, filament_id: '90002', max_flow: 16 }
const idle = {
    configfile: { settings: { pa_tester: { high_flow: 12 } } },
    print_stats: { state: 'standby' },
    webhooks: { state: 'ready' },
}

describe('cfsPaCurveText', () => {
    it('reads the curve and its flows', () => {
        expect(cfsPaCurveText(curve)).toBe('0.36 × flow^-0.76, min 10 mm³/s')
        expect(cfsPaCurveText({ ...curve, max_flow: 25 })).toBe('0.36 × flow^-0.76, min 10, max 25 mm³/s')
        expect(cfsPaCurveText(null)).toBe('')
    })
})

describe('cfsPaCurveError and cfsPaCurveParam', () => {
    const empty = { advance: null, flow_exponent: null, min_flow: null, max_flow: null }
    it('accepts a full curve or none', () => {
        expect(cfsPaCurveError(curve)).toBe('')
        expect(cfsPaCurveError(empty)).toBe('')
        expect(cfsPaCurveParam(curve, false)).toBe('0.36,0.76,10')
        expect(cfsPaCurveParam({ ...curve, max_flow: 25 }, false)).toBe('0.36,0.76,10,25')
    })
    it('mirrors the box validation', () => {
        expect(cfsPaCurveError({ ...empty, advance: 0.3 })).toMatch('together')
        expect(cfsPaCurveError({ ...curve, flow_exponent: 1 })).toMatch('exponent')
        expect(cfsPaCurveError({ ...curve, max_flow: 15 })).toMatch('twice')
        expect(cfsPaCurveParam({ ...curve, flow_exponent: 1 }, false)).toBeNull()
    })
    it('clears a saved curve only when the fields were emptied', () => {
        expect(cfsPaCurveParam(empty, true)).toBe('')
        expect(cfsPaCurveParam(empty, false)).toBeNull()
    })
})

describe('cfsAdaptivePaCalibrationBlock', () => {
    it('runs for a loaded custom filament with the flag on while idle', () => {
        expect(cfsAdaptivePaCalibrationBlock(idle, [loaded], filament)).toBe('')
    })
    it('says why it cannot run', () => {
        expect(cfsAdaptivePaCalibrationBlock(idle, [loaded], { ...filament, adaptive_pa: false })).toMatch('on first')
        expect(cfsAdaptivePaCalibrationBlock({ ...idle, configfile: {} }, [loaded], filament)).toMatch('pa_tester')
        expect(
            cfsAdaptivePaCalibrationBlock({ ...idle, print_stats: { state: 'printing' } }, [loaded], filament)
        ).toMatch('printing')
        expect(cfsAdaptivePaCalibrationBlock(idle, [{ ...loaded, loaded: false }], filament)).toMatch('Load')
        expect(cfsAdaptivePaCalibrationBlock(idle, [{ ...loaded, max_flow: 8 }], filament)).toMatch('by hand')
    })
})

describe('cfsAdaptivePaFlows', () => {
    it('drops the flows above the max flow', () => {
        expect(cfsAdaptivePaFlows(15)).toEqual([4, 8, 12])
        expect(cfsAdaptivePaFlows(null)).toEqual([4, 8, 12, 16, 20])
    })
})
