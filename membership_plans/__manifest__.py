# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.
{
    'name': 'Membership',
    'version': '18.0.0.1',
    'summary': 'Membership management for members',
    'sequence': 10,
    'description': """
Membership plan
====================
To manage members, membership plans and membership products and restrict login for only active members    
    """,
    'category': 'Accounting/Accounting',
    'website': 'https://www.syrupsbiz.com',
    'depends': ['membership', 'account', 'event_sale', 'sale_project'],
    'data': [
        'security/ir.model.access.csv',
        'views/membership_view.xml',
        'views/membership_template.xml',
        'data/ir_sequence_view.xml',
        'data/membership_data.xml',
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
