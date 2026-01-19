from odoo import models
from ast import literal_eval
from odoo.addons.auth_signup.models.res_partner import SignupError


class ResUsers(models.Model):
    _inherit = 'res.users'

    def _create_internal_user_from_template(self, values):
        template_user = self.env.ref('base.default_user', False)
        # template_user = self.browse(template_user_id)
        print(template_user, 'user ot templates')
        # create a copy of the template user (attached to a specific partner_id if given)
        values['active'] = True
        try:
            with self.env.cr.savepoint():
                return template_user.with_context(no_reset_password=True).copy(values)
        except Exception as e:
            print(str(e))
            # copy may failed if asked login is not available.
            raise SignupError(str(e))
