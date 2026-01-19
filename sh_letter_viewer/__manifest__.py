# -*- coding: utf-8 -*-
# Part of Softhealer Technologies.
{
    "name": "Letters Viewer",
    "author": "Nay Htet Sann",
    "website": "https://www.linkedin.com/in/nay-htet-sann/",
    "license": "OPL-1",
    "category": "Extra Tools",
    "summary": """
sh letter viewer
""",
    "description": """
Allow to view, edit, send and download sh letter
""",
    "version": "14.0.3",
    "depends": [
        "web", "sh_certificate", "project", "x_spreadsheet"],
        # , "elrace_partner_views"],
    "application": True,
    "data": [
        "security/ir.model.access.csv",
        "views/assets.xml",
        "views/letter_request_view.xml",
    ],
    'qweb': [
        'static/src/xml/letter_view_form.xml',
    ],
    "auto_install": False,
    "installable": True,
}
