# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.
{
    'name': 'Project Paid Tasks',
    'version': '18.0.0.1',
    'summary': 'To allow paid tasks only',
    'sequence': 11,
    'description': """
Membership plan
====================
To allow related paid tasks only to users  
    """,
    'category': 'Accounting/Accounting',
    'website': 'https://www.syrupsbiz.com',
    'depends': ['project', 'sale_project', 'account'],
    'data': [
        'views/project_task_view.xml',
        'views/project_task_templates.xml',
    ],
    'demo': [
        # 'demo/account_demo.xml',
    ],
    'installable': True,
    'application': True,
    'assets': {
        'web.assets_frontend': [
            'project_paid_task/static/src/js/project_task.js',
        ],
    },
    'license': 'LGPL-3',
}
