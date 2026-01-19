# -*- coding: utf-8 -*-
{
    'name': "jwt_provider",
    'summary': """
        Provide a simple rest using jwt for odoo 14""",
    'description': """
        Key features:
         - jwt supported
         - Login via endpoint
    """,
    'author': "Thuya Htut",
    'category': 'API',
    'version': '0.1',

    # any module necessary for this one to work correctly
    'depends': ['web', 'auth_signup', 'sale_spreadsheet', 'mail'],
    'external_dependencies': {
        'python': ['jwt', 'simplejson'],
    },
    'data': [
        'data/ir_config_param.xml',
        'security/security.xml',
        'security/ir.model.access.csv',
        'views/user_view.xml',
        'views/res_config_settings.xml',
        'views/access_token.xml',
        'views/template_view.xml'

    ],
}