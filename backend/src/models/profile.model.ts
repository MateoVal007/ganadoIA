import type { ResultSetHeader } from 'mysql2';
import { AppError } from '../errors/app-error.js';
import { withUniquePhone } from './phone.model.js';

export const profileModel = {
  async updateProfile(
    userId: number,
    input: {
      firstName: string;
      lastName: string;
      phone?: string;
      country?: string;
      profileImageData?: string;
    },
  ) {
    return withUniquePhone(input.phone, userId, async (connection, phone) => {
      const [result] = await connection.execute<ResultSetHeader>(
        "UPDATE users SET first_name=?,last_name=?,phone=IF(?, ?, phone),country=COALESCE(?,country),profile_image_data=COALESCE(?,profile_image_data),updated_at=NOW() WHERE id=? AND status='ACTIVE'",
        [
          input.firstName,
          input.lastName,
          input.phone !== undefined,
          phone,
          input.country ?? null,
          input.profileImageData ?? null,
          userId,
        ],
      );
      if (!result.affectedRows) throw new AppError(404, 'No se encontró el perfil activo.');
      return { message: 'Perfil actualizado correctamente.', profile: { ...input, phone } };
    });
  },
};
