import unittest
from manifest import build, digest, holds


def fact(**changes):
    row = dict(version_id='one', source_system='CTB', trading_date='2026-07-08', product_ref='site:1:code:1:A', quantity='2', unit_cost='3', total_cost='6', gross='10', selected_net='9', sales_nature='FOOD', alias_eligible=True, cost_supported=True, tax='1', policies=[])
    return row | changes


class ManifestTest(unittest.TestCase):
    def test_fact_limit_rejects_incomplete_capture(self):
        with self.assertRaisesRegex(ValueError, 'Fact limit exceeded'):
            build([fact()] * 50001, {})
        self.assertEqual(50000,build([fact()] * 50000, {})[1]['observations'])

    def test_zero_and_missing_distinct(self):
        self.assertIn('zero_unit_nonzero_quantity', holds(fact(unit_cost='0', total_cost='0',cost_supported=False)))
        self.assertNotIn('cost_missing', holds(fact(unit_cost='0')))
        self.assertIn('cost_missing', holds(fact(unit_cost=None)))
        self.assertEqual([], holds(fact(quantity='0',unit_cost='0',total_cost='0',gross='0')))

    def test_holds_independent(self):
        flags=holds(fact(sales_nature='UNKNOWN',selected_net=None,total_cost='8'))
        self.assertTrue({'classification','tax_or_selected_basis','arithmetic'} <= set(flags))

    def test_sign_and_tolerance(self):
        self.assertEqual([], holds(fact(quantity='-2',gross='-10',total_cost='-6')))
        self.assertIn('unsupported_sign',holds(fact(quantity='0')))
        self.assertNotIn('arithmetic',holds(fact(total_cost='6.01')))
        self.assertIn('arithmetic',holds(fact(total_cost='6.0101')))

    def test_stable_identity_day_and_binding(self):
        a,b=fact(),fact(version_id='two')
        first,aggregate=build([a,b],{'sql':'one'})
        self.assertEqual(first,build([b,a],{'sql':'one'})[0])
        self.assertEqual(1,aggregate['identity_days'])
        for field,value in [('tax',None),('unit_cost','0'),('policies',[{'id':4}]),('version_id','new')]:
            self.assertNotEqual(first['manifest_sha256'],build([a,b|{field:value}],{'sql':'one'})[0]['manifest_sha256'])
        self.assertNotEqual(first['manifest_sha256'],build([a,b],{'sql':'two'})[0]['manifest_sha256'])
        self.assertEqual(2,build([a,b|{'trading_date':'2026-07-09'}],{})[1]['identity_days'])
        self.assertEqual(2,build([a|{'product_ref':None},b|{'product_ref':None}],{})[1]['identity_days'])

if __name__=='__main__':
    unittest.main()
