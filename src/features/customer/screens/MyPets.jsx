// Author: Sai Kolanupaka
// Screen split out of PetclubApp.jsx; receives the parent state it uses as props.
import { Glyph } from "../../../components/Icon.jsx";
import { speciesEmoji } from "../customerData.js";
import { SkeletonList } from "../../../shared/ui.jsx";

export function MyPets({ loadingPets, filteredPets, openPet, pets, search, setForm, setModal, setSearch }) {
  return (<div className="p-4 animate-fade-in">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-extrabold text-gray-900">My Pets</h1>
          <p className="text-xs text-gray-400">{pets.length} companion{pets.length!==1?"s":""}</p>
        </div>
        <button onClick={() => { setForm({species:"dog"}); setModal("addPet"); }}
          className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-orange transition-all active:scale-95">
          + Add Pet
        </button>
      </div>

      {pets.length > 1 && (
        <div className="relative mb-4">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300"><Glyph e="🔍" /></span>
          <input type="search" placeholder="Search pets…" value={search} onChange={e => setSearch(e.target.value)}
            className="w-full border border-gray-200 rounded-xl pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-orange-400 bg-white" />
        </div>
      )}

      {loadingPets ? <SkeletonList count={2} label="Loading pets" /> : filteredPets.length === 0 ? (
        <div className="text-center py-16 text-gray-300">
          <div className="text-5xl mb-3"><Glyph e="🐾" /></div>
          <div className="font-bold text-gray-500">{search ? "No pets found" : "No pets yet"}</div>
          {!search && <button onClick={() => { setForm({species:"dog"}); setModal("addPet"); }} className="mt-4 btn-primary px-8 py-2.5 rounded-2xl text-sm w-auto inline-flex">Add your first pet</button>}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredPets.map(p => {
            const cnt = p.records.grooming.length + p.records.training.length + p.records.food.length + p.records.vet.length;
            return (
              <button key={p.id} onClick={() => openPet(p.id)}
                className="w-full text-left bg-white rounded-2xl border border-gray-100 shadow-card hover:shadow-card-hover hover:border-orange-100 transition-all active:scale-[0.98] overflow-hidden">
                <div className="flex items-center gap-4 p-4">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-4xl shrink-0 ${p.species==="dog" ? "bg-gradient-to-br from-orange-50 to-amber-100" : "bg-gradient-to-br from-purple-50 to-pink-100"}`}>
                    <Glyph e={speciesEmoji(p.species)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="font-extrabold text-gray-900 text-base">{p.name}</h2>
                    <p className="text-sm text-gray-500 mt-0.5">{p.breed}{p.gender ? ` · ${p.gender}` : ""}{p.age ? ` · ${p.age}` : ""}</p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {cnt > 0
                        ? <span className="text-[10px] font-bold bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{cnt} record{cnt!==1?"s":""}</span>
                        : <span className="text-[10px] font-semibold text-gray-300 italic">No records yet</span>}
                      {p.weight && <span className="text-[10px] font-bold bg-blue-50 text-blue-400 px-2 py-0.5 rounded-full"><Glyph e="⚖️" /> {p.weight}</span>}
                    </div>
                  </div>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${p.species==="dog" ? "bg-orange-50 text-orange-400" : "bg-purple-50 text-purple-400"}`}>→</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>);
}
