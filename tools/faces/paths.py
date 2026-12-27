"""Where the pictures and the models live while the portraits are painted. Nothing of it belongs in the repository."""
import os,json
HERE=os.path.dirname(os.path.abspath(__file__))
WORK=os.environ.get('ARENA_FACES_DIR','/tmp/arena-faces')
for d in('base','look','heal','oni','px80'):os.makedirs(f'{WORK}/{d}',exist_ok=True)
def cast():
    """cast.json comes from `node tools/build-faces.mjs --cast`."""
    return json.load(open(f'{WORK}/cast.json'))
# The seed of the face that was chosen for each fighter.
PICK={"aurelio": 11, "brasa": 11, "bruno": 11, "ceniza": 11, "cuervo": 11, "daigo": 11, "elena": 11, "escarcha": 11, "gorr": 11, "hana": 13, "kai": 11, "kenji": 11, "leo": 11, "lobo": 11, "mara": 11, "oni": 11, "petra": 11, "raiz": 11, "rin": 11, "roca": 14, "seki": 11, "selene": 11, "silva": 11, "ulf": 11, "zumbo": 11, "volta": 12, "bastion": 12, "kitsu": 13}
