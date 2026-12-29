-- Remove only the ten optional demo drivers.
delete from amm.browser_drivers
where id between 'a77de000-8ea3-45a7-93be-000000000001' and 'a77de000-8ea3-45a7-93be-000000000010';