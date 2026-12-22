-- Complete parallel language strings without changing the underlying sourced facts.
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.capacity','270 asientos según ficha de eventos / 270 seats according to the events listing','$.rooms','200 habitaciones / 200 rooms'),version=version+1 WHERE id='sipopo-sofitel' AND created_by='source-import';
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.permit','Se requiere permiso oficial. Confirma el procedimiento antes de viajar. / Official permission is required. Confirm the procedure before travelling.'),version=version+1 WHERE id='access-ureka' AND created_by='source-import';
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.permit','Suele exigirse autorización para zonas turísticas del interior. Confirma permiso, entrada y guía antes de salir. / Authorization is commonly required for inland tourist areas. Confirm permission, entry and a guide before departure.'),version=version+1 WHERE id='access-monte' AND created_by='source-import';
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.permit','Se requiere permiso oficial. Para salir en barco desde Kogo, presenta la autorización a la policía antes de embarcar. / Official permission required. For boats leaving Kogo, present authorization to the police before departure.'),version=version+1 WHERE id='access-corisco' AND created_by='source-import';
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.permit','España desaconseja las visitas turísticas a Annobón. Se exige autorización oficial. Consulta el aviso vigente antes de planificar. / Spain currently advises against tourist visits to Annobón. Official permission is required. Read current advice before planning.','$.mode','Conexión aérea o marítima sin verificar / Air or sea connection unverified'),version=version+1 WHERE id='access-annobon' AND created_by='source-import';
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.permit','La orientación consular indica autorización para Elobey Grande y Chico. Confirma los trámites y condiciones con la autoridad local. / Consular guidance states that authorization is required for Elobey Grande and Chico. Confirm current procedures and conditions with the local authority.'),version=version+1 WHERE id='access-elobey-grande' AND created_by='source-import';
--> statement-breakpoint
UPDATE programme_records SET payload=json_set(payload,'$.countries','Guinea Ecuatorial, Camerún, Gabón / Equatorial Guinea, Cameroon, Gabon'),version=version+1 WHERE id='regional-cooperation' AND created_by='source-import';
