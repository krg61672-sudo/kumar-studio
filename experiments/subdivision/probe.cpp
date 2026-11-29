#include <opensubdiv/far/topologyDescriptor.h>
#include <opensubdiv/far/topologyRefinerFactory.h>
#include <opensubdiv/far/primvarRefiner.h>
#include <cmath>
#include <memory>
#include <vector>
#include <iostream>
namespace Far=OpenSubdiv::Far;
struct Vertex {
 float x=0,y=0,z=0;
 void Clear(void* = nullptr){x=y=z=0;}
 void AddWithWeight(Vertex const& v,float w){x+=v.x*w;y+=v.y*w;z+=v.z*w;}
};
int main(){
 int counts[]={4};
 int indices[]={0,1,2,3};
 Far::TopologyDescriptor desc;
 desc.numVertices=4;desc.numFaces=1;desc.numVertsPerFace=counts;desc.vertIndicesPerFace=indices;
 OpenSubdiv::Sdc::Options options;
 options.SetVtxBoundaryInterpolation(OpenSubdiv::Sdc::Options::VTX_BOUNDARY_EDGE_ONLY);
 using Factory=Far::TopologyRefinerFactory<Far::TopologyDescriptor>;
 std::unique_ptr<Far::TopologyRefiner> ref(Factory::Create(desc,Factory::Options(OpenSubdiv::Sdc::SCHEME_CATMARK,options)));
 if(!ref)return 1;
 ref->RefineUniform(Far::TopologyRefiner::UniformOptions(1));
 auto const& level=ref->GetLevel(1);
 if(level.GetNumVertices()!=9||level.GetNumFaces()!=4)return 2;
 std::vector<Vertex> src={{0,0,0},{1,0,0},{1,1,0},{0,1,0}},dst(level.GetNumVertices());
 Far::PrimvarRefiner(*ref).Interpolate(1,src,dst);
 bool center=false;
 for(auto const& v:dst){if(!std::isfinite(v.x)||!std::isfinite(v.y)||std::abs(v.z)>1e-6)return 3;
 if(std::abs(v.x-.5)<1e-6&&std::abs(v.y-.5)<1e-6)center=true;}
 if(!center)return 4;
 std::cout<<"PASS: quad -> four quads; nine finite vertices; center preserved\n";
}
