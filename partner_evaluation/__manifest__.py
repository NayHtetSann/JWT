# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.
{
    'name': 'Partner Evaluation',
    'version': '18.0.0.1',
    'summary': 'To evaluate partner',
    'sequence': 11,
    'description': """
Partner Evaluation
====================
To evaluate partner with defined questions
    """,
    'category': 'Sales/Sales',
    'website': 'https://www.syrupsbiz.com',
    'depends': ['base', 'sale'],
    'data': [
        'security/ir.model.access.csv',
        'views/res_partner_view.xml',
        'views/evaluation_view.xml',
    ],
    'demo': [
        # 'demo/account_demo.xml',
    ],
    'installable': True,
    'application': True,
    'assets': {
    },
    'license': 'LGPL-3',
}
